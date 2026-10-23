from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from django.db import IntegrityError, transaction
from django.db.models import Count, Prefetch, Q, QuerySet
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema
from rest_framework import serializers, status
from rest_framework.request import Request
from rest_framework.response import Response

from accounts.models import AccountProfile
from common.api_errors import ApiConflict
from glucose.api import UserScopedAPIView
from glucose.models import GlucoseEntry, Tag
from glucose.pagination import (
    apply_cursor,
    decode_cursor,
    page_result,
    parse_limit,
)
from glucose.serializers import (
    ApiErrorEnvelopeSerializer,
    GlucoseEntryPageSerializer,
    GlucoseEntrySerializer,
    GlucoseEntryWriteSerializer,
    TagListItemSerializer,
    TagNameSerializer,
    TagPageSerializer,
    TagSerializer,
    create_tag,
    normalize_tag_name,
)


class TagCollectionView(UserScopedAPIView):
    serializer_class = TagSerializer
    throttle_scope = "tag_write"

    @extend_schema(
        operation_id="tags_list",
        responses={200: TagPageSerializer, 401: ApiErrorEnvelopeSerializer},
        parameters=[
            OpenApiParameter("search", str, description="Search tag names."),
            OpenApiParameter("include_archived", bool),
            OpenApiParameter("limit", int),
            OpenApiParameter("cursor", str),
        ],
    )
    def get(self, request: Request) -> Response:
        profile = self.profile
        now = timezone.now()
        include_archived = parse_boolean(
            request.query_params.get("include_archived"), "include_archived"
        )
        queryset = (
            Tag.objects.filter(user=profile)
            .annotate(
                usage_count=Count("glucoseentrytag", filter=Q(glucoseentrytag__user=profile)),
                recent_usage_count=Count(
                    "glucoseentrytag",
                    filter=Q(
                        glucoseentrytag__user=profile,
                        glucoseentrytag__glucose_entry__measured_at__gte=now - timedelta(days=7),
                        glucoseentrytag__glucose_entry__measured_at__lte=now,
                    ),
                ),
            )
            .order_by("created_at", "id")
        )
        if not include_archived:
            queryset = queryset.filter(archived_at__isnull=True)
        search = request.query_params.get("search")
        if search:
            if len(search) > 64:
                raise serializers.ValidationError(
                    {"search": "Search must be 64 characters or fewer."}
                )
            queryset = queryset.filter(name__icontains=search.strip())
        return cursor_response(
            queryset,
            request,
            serializer_class=TagListItemSerializer,
            position_field="created_at",
            descending=False,
        )

    @extend_schema(
        operation_id="tags_create",
        request=TagNameSerializer,
        responses={
            201: TagSerializer,
            401: ApiErrorEnvelopeSerializer,
            409: ApiErrorEnvelopeSerializer,
            422: ApiErrorEnvelopeSerializer,
        },
    )
    def post(self, request: Request) -> Response:
        serializer = TagNameSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tag = create_tag(self.profile, serializer.validated_data["name"])
        return Response(TagSerializer(tag).data, status=status.HTTP_201_CREATED)

    @property
    def profile(self) -> AccountProfile:
        return self.request.user.profile


class TagDetailView(UserScopedAPIView):
    serializer_class = TagSerializer

    def get_object(self, tag_id: UUID, *, lock: bool = False) -> Tag:
        queryset = Tag.objects.filter(user=self.profile)
        if lock:
            queryset = queryset.select_for_update()
        return get_object_or_404(queryset, id=tag_id)

    @property
    def profile(self) -> AccountProfile:
        return self.request.user.profile

    @extend_schema(
        operation_id="tags_rename",
        request=TagNameSerializer,
        responses={
            200: TagSerializer,
            404: ApiErrorEnvelopeSerializer,
            409: ApiErrorEnvelopeSerializer,
        },
    )
    def patch(self, request: Request, tag_id: UUID) -> Response:
        serializer = TagNameSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        name = serializer.validated_data["name"]
        normalized_name = normalize_tag_name(name)
        try:
            with transaction.atomic():
                AccountProfile.objects.select_for_update().get(pk=self.profile.pk)
                tag = self.get_object(tag_id, lock=True)
                duplicate = Tag.objects.filter(
                    user=self.profile,
                    normalized_name=normalized_name,
                ).exclude(id=tag.id)
                if duplicate.exists():
                    existing = duplicate.get()
                    raise ApiConflict(
                        "TAG_ALREADY_EXISTS",
                        "A tag with this name already exists.",
                        {"id": str(existing.id), "archived": existing.archived_at is not None},
                    )
                tag.name = name
                tag.normalized_name = normalized_name
                tag.save(update_fields=("name", "normalized_name", "updated_at"))
        except IntegrityError as error:
            raise ApiConflict(
                "TAG_ALREADY_EXISTS", "A tag with this name already exists."
            ) from error
        return Response(TagSerializer(tag).data)

    @extend_schema(
        operation_id="tags_archive",
        responses={204: None, 404: ApiErrorEnvelopeSerializer},
    )
    def delete(self, request: Request, tag_id: UUID) -> Response:
        with transaction.atomic():
            tag = self.get_object(tag_id, lock=True)
            if tag.archived_at is None:
                tag.archived_at = timezone.now()
                tag.save(update_fields=("archived_at", "updated_at"))
        return Response(status=status.HTTP_204_NO_CONTENT)


class TagRestoreView(UserScopedAPIView):
    serializer_class = TagSerializer

    @property
    def profile(self) -> AccountProfile:
        return self.request.user.profile

    @extend_schema(
        operation_id="tags_restore",
        responses={
            200: TagSerializer,
            404: ApiErrorEnvelopeSerializer,
            409: ApiErrorEnvelopeSerializer,
        },
    )
    def post(self, request: Request, tag_id: UUID) -> Response:
        with transaction.atomic():
            AccountProfile.objects.select_for_update().get(pk=self.profile.pk)
            tag = get_object_or_404(
                Tag.objects.filter(user=self.profile).select_for_update(),
                id=tag_id,
            )
            if tag.archived_at is not None:
                active_count = Tag.objects.filter(
                    user=self.profile,
                    archived_at__isnull=True,
                ).count()
                if active_count >= 30:
                    raise ApiConflict(
                        "TAG_LIMIT_REACHED",
                        "The account already has the maximum number of active tags.",
                        {"max_active_tags": 30},
                    )
                tag.archived_at = None
                tag.save(update_fields=("archived_at", "updated_at"))
        return Response(TagSerializer(tag).data)


class GlucoseEntryCollectionView(UserScopedAPIView):
    serializer_class = GlucoseEntrySerializer
    throttle_scope = "glucose_write"

    @extend_schema(
        operation_id="glucose_entries_list",
        responses={200: GlucoseEntryPageSerializer, 401: ApiErrorEnvelopeSerializer},
        parameters=[
            OpenApiParameter("from", OpenApiTypes.DATETIME),
            OpenApiParameter("to", OpenApiTypes.DATETIME),
            OpenApiParameter(
                "context",
                str,
                enum=GlucoseEntry.Context.values,
            ),
            OpenApiParameter("tag_ids", str, description="Comma-separated tag UUIDs."),
            OpenApiParameter("tag_match", str, enum=("any", "all")),
            OpenApiParameter("source", str, enum=GlucoseEntry.Source.values),
            OpenApiParameter("limit", int),
            OpenApiParameter("cursor", str),
        ],
    )
    def get(self, request: Request) -> Response:
        queryset = GlucoseEntry.objects.filter(user=self.profile).prefetch_related(
            Prefetch("tags", queryset=Tag.objects.order_by("id"))
        )
        queryset = filter_entries(queryset, request.query_params)
        return cursor_response(
            queryset.order_by("-measured_at", "-id"),
            request,
            serializer_class=GlucoseEntrySerializer,
            position_field="measured_at",
            descending=True,
            context={"profile": self.profile},
        )

    @extend_schema(
        operation_id="glucose_entries_create",
        request=GlucoseEntryWriteSerializer,
        responses={
            201: GlucoseEntrySerializer,
            401: ApiErrorEnvelopeSerializer,
            422: ApiErrorEnvelopeSerializer,
        },
    )
    def post(self, request: Request) -> Response:
        serializer = GlucoseEntryWriteSerializer(
            data=request.data,
            context={"request": request, "profile": self.profile},
        )
        serializer.is_valid(raise_exception=True)
        entry = serializer.save()
        return Response(
            GlucoseEntrySerializer(
                entry,
                context={"request": request, "profile": self.profile},
            ).data,
            status=status.HTTP_201_CREATED,
        )

    @property
    def profile(self) -> AccountProfile:
        return self.request.user.profile


class GlucoseEntryDetailView(UserScopedAPIView):
    serializer_class = GlucoseEntrySerializer

    def get_queryset(self) -> QuerySet[GlucoseEntry]:
        return GlucoseEntry.objects.filter(user=self.profile).prefetch_related(
            Prefetch("tags", queryset=Tag.objects.order_by("id"))
        )

    @property
    def profile(self) -> AccountProfile:
        return self.request.user.profile

    @extend_schema(
        operation_id="glucose_entry_retrieve",
        responses={200: GlucoseEntrySerializer, 404: ApiErrorEnvelopeSerializer},
    )
    def get(self, request: Request, entry_id: UUID) -> Response:
        entry = get_object_or_404(self.get_queryset(), id=entry_id)
        return Response(
            GlucoseEntrySerializer(
                entry, context={"request": request, "profile": self.profile}
            ).data
        )

    @extend_schema(
        operation_id="glucose_entry_update",
        request=GlucoseEntryWriteSerializer(partial=True),
        responses={
            200: GlucoseEntrySerializer,
            404: ApiErrorEnvelopeSerializer,
            409: ApiErrorEnvelopeSerializer,
            422: ApiErrorEnvelopeSerializer,
        },
    )
    def patch(self, request: Request, entry_id: UUID) -> Response:
        with transaction.atomic():
            entry = get_object_or_404(self.get_queryset().select_for_update(), id=entry_id)
            serializer = GlucoseEntryWriteSerializer(
                entry,
                data=request.data,
                partial=True,
                context={"request": request, "profile": self.profile},
            )
            serializer.is_valid(raise_exception=True)
            entry = serializer.save()
        return Response(
            GlucoseEntrySerializer(
                entry, context={"request": request, "profile": self.profile}
            ).data
        )

    @extend_schema(
        operation_id="glucose_entry_delete",
        responses={
            204: None,
            404: ApiErrorEnvelopeSerializer,
            409: ApiErrorEnvelopeSerializer,
        },
    )
    def delete(self, request: Request, entry_id: UUID) -> Response:
        entry = get_object_or_404(self.get_queryset(), id=entry_id)
        if entry.source != GlucoseEntry.Source.MANUAL:
            raise ApiConflict(
                "DEVICE_ENTRY_READ_ONLY",
                "Device measurements cannot be deleted through this endpoint.",
            )
        entry.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def parse_boolean(value: str | None, field: str) -> bool:
    if value is None or value == "false":
        return False
    if value == "true":
        return True
    raise serializers.ValidationError({field: "Use 'true' or 'false'."})


def parse_tag_ids(raw_value: str | None) -> list[UUID]:
    if raw_value is None:
        return []
    try:
        values = [UUID(item) for item in raw_value.split(",")]
    except (ValueError, AttributeError) as error:
        raise serializers.ValidationError(
            {"tag_ids": "Provide comma-separated UUID values."}
        ) from error
    if not values or any(not item for item in raw_value.split(",")):
        raise serializers.ValidationError({"tag_ids": "Provide comma-separated UUID values."})
    return list(dict.fromkeys(values))


def parse_datetime(raw_value: str | None, field: str) -> datetime | None:
    if raw_value is None:
        return None
    try:
        value = serializers.DateTimeField(default_timezone=UTC).run_validation(raw_value)
    except serializers.ValidationError as error:
        raise serializers.ValidationError({field: error.detail}) from error
    if timezone.is_naive(value):
        raise serializers.ValidationError({field: "Timestamp must include a timezone offset."})
    return value


def filter_entries(queryset: QuerySet[GlucoseEntry], params: Any) -> QuerySet[GlucoseEntry]:
    start = parse_datetime(params.get("from"), "from")
    end = parse_datetime(params.get("to"), "to")
    if start is not None and end is not None and start >= end:
        raise serializers.ValidationError({"to": "Must be later than 'from'."})
    if start is not None:
        queryset = queryset.filter(measured_at__gte=start)
    if end is not None:
        queryset = queryset.filter(measured_at__lt=end)

    context = params.get("context")
    if context:
        if context not in GlucoseEntry.Context.values:
            raise serializers.ValidationError({"context": "Invalid glucose context."})
        queryset = queryset.filter(context=context)

    source = params.get("source")
    if source:
        if source not in GlucoseEntry.Source.values:
            raise serializers.ValidationError({"source": "Invalid measurement source."})
        queryset = queryset.filter(source=source)

    tag_ids = parse_tag_ids(params.get("tag_ids"))
    tag_match = params.get("tag_match", "any")
    if tag_match not in {"any", "all"}:
        raise serializers.ValidationError({"tag_match": "Use 'any' or 'all'."})
    if params.get("tag_match") is not None and not tag_ids:
        raise serializers.ValidationError({"tag_match": "tag_ids is required with tag_match."})
    if tag_ids:
        if tag_match == "all":
            queryset = queryset.annotate(
                matching_tag_count=Count("tags", filter=Q(tags__id__in=tag_ids), distinct=True)
            ).filter(matching_tag_count=len(tag_ids))
        else:
            queryset = queryset.filter(tags__id__in=tag_ids).distinct()
    return queryset


def cursor_response(
    queryset: QuerySet[Any],
    request: Request,
    *,
    serializer_class: type[serializers.BaseSerializer[Any]],
    position_field: str,
    descending: bool,
    context: dict[str, Any] | None = None,
) -> Response:
    limit = parse_limit(request.query_params.get("limit"))
    cursor = decode_cursor(request.query_params.get("cursor"))
    queryset = apply_cursor(
        queryset,
        cursor=cursor,
        position_field=position_field,
        descending=descending,
    )
    rows = list(queryset[: limit + 1])
    page, next_cursor = page_result(rows, limit=limit, position_field=position_field)
    serialized = serializer_class(page, many=True, context=context or {"request": request}).data
    return Response({"items": serialized, "next_cursor": next_cursor})
