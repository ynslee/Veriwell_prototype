import re
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal
from typing import Any
from uuid import UUID

from django.db import IntegrityError, transaction
from rest_framework import serializers

from accounts.models import AccountProfile
from common.api_errors import ApiConflict
from common.log_dates import log_date_too_old
from glucose.models import GlucoseEntry, GlucoseEntryTag, Tag

MG_DL = "mg/dL"
MMOL_L = "mmol/L"
MG_DL_PER_MMOL_L = Decimal("18")
MAX_GLUCOSE_VALUE = Decimal("9999.99")
MG_DL_QUANTUM = Decimal("0.001")


class TagIdsField(serializers.ListField):
    child = serializers.UUIDField()

    def __init__(self, **kwargs: Any) -> None:
        super().__init__(required=False, **kwargs)

    def get_attribute(self, instance: GlucoseEntry) -> GlucoseEntry:
        return instance

    def to_representation(self, instance: GlucoseEntry) -> list[str]:
        return [str(tag.id) for tag in instance.tags.all()]


class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields: tuple[str, ...] = ("id", "name", "archived_at", "created_at", "updated_at")
        read_only_fields = ("id", "archived_at", "created_at", "updated_at")


class TagListItemSerializer(TagSerializer):
    usage_count = serializers.IntegerField(read_only=True, min_value=0)
    recent_usage_count = serializers.IntegerField(read_only=True, min_value=0)

    class Meta(TagSerializer.Meta):
        fields = (*TagSerializer.Meta.fields, "usage_count", "recent_usage_count")


class TagPageSerializer(serializers.Serializer):
    items = TagListItemSerializer(many=True)
    next_cursor = serializers.CharField(allow_null=True)


class TagNameSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=64, min_length=1, trim_whitespace=True)

    def validate_name(self, value: str) -> str:
        normalized_name = normalize_tag_name(value)
        if not normalized_name:
            raise serializers.ValidationError("Tag name cannot be blank.")
        if len(normalized_name) > 64:
            raise serializers.ValidationError("Normalized tag name exceeds 64 characters.")
        return value.strip()


class GlucoseUnitField(serializers.ChoiceField):
    def get_attribute(self, instance: GlucoseEntry) -> str:
        return MG_DL

    def to_representation(self, value: Any) -> str:
        return MG_DL


class GlucoseEntryWriteSerializer(serializers.ModelSerializer):
    value = serializers.DecimalField(
        max_digits=6,
        decimal_places=2,
        min_value=Decimal("0.01"),
        max_value=MAX_GLUCOSE_VALUE,
        help_text="Submitted measurement; accepts at most two fractional digits.",
        source="glucose_mg_dl",
        coerce_to_string=False,
    )
    unit = GlucoseUnitField(
        choices=AccountProfile.GlucoseUnit.choices,
        required=False,
    )
    measured_at = serializers.DateTimeField(default_timezone=UTC)
    context = serializers.ChoiceField(choices=GlucoseEntry.Context.choices)
    source = serializers.ChoiceField(
        choices=GlucoseEntry.Source.choices,
        required=False,
        default=GlucoseEntry.Source.MANUAL,
    )
    tag_ids = TagIdsField()

    class Meta:
        model = GlucoseEntry
        fields = (
            "id",
            "value",
            "unit",
            "measured_at",
            "context",
            "note",
            "source",
            "tag_ids",
            "created_at",
            "updated_at",
        )
        read_only_fields: tuple[str, ...] = ("id", "created_at", "updated_at")

    def get_fields(self) -> dict[str, serializers.Field[Any, Any]]:
        fields = super().get_fields()
        fields["unit"].required = self.instance is None and not self.partial
        return fields

    def validate_measured_at(self, value: datetime) -> datetime:
        raw_value = self.initial_data.get("measured_at")
        if isinstance(raw_value, str) and not re.search(
            r"(?:Z|[+-]\d{2}:\d{2})$",
            raw_value,
            flags=re.IGNORECASE,
        ):
            raise serializers.ValidationError("Timestamp must include a timezone offset.")
        is_new_timestamp = not isinstance(self.instance, GlucoseEntry) or (
            value != self.instance.measured_at
        )
        if is_new_timestamp and log_date_too_old(value):
            raise serializers.ValidationError("Choose a date within the past five years.")
        return value

    def validate_source(self, value: str) -> str:
        if value != GlucoseEntry.Source.MANUAL:
            raise serializers.ValidationError("Device measurements require an ingestion flow.")
        return value

    def validate_tag_ids(self, value: list[UUID]) -> list[UUID]:
        if len(value) != len(set(value)):
            raise serializers.ValidationError("Duplicate tag IDs are not allowed.")
        profile = self.context["profile"]
        tags = list(Tag.objects.select_for_update().filter(user=profile, id__in=value))
        if len(tags) != len(value):
            raise serializers.ValidationError("One or more tags are not available to this account.")

        current_ids: set[UUID] = set()
        if isinstance(self.instance, GlucoseEntry):
            current_ids = set(self.instance.tags.values_list("id", flat=True))
        unavailable = [
            tag for tag in tags if tag.archived_at is not None and tag.id not in current_ids
        ]
        if unavailable:
            raise serializers.ValidationError("Archived tags cannot be newly assigned.")
        return value

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        if "glucose_mg_dl" in attrs:
            if self.instance is None and "unit" not in attrs:
                raise serializers.ValidationError({"unit": "This field is required."})
            if self.instance is not None and "unit" not in attrs:
                raise serializers.ValidationError(
                    {"unit": "Provide a unit whenever value is changed."}
                )
            value = attrs["glucose_mg_dl"]
            if value <= 0:
                raise serializers.ValidationError({"value": "Value must be greater than zero."})
            attrs["original_value"] = value
            attrs["original_unit"] = attrs["unit"]
            if attrs["unit"] == MMOL_L:
                value *= MG_DL_PER_MMOL_L
            value = value.quantize(MG_DL_QUANTUM, rounding=ROUND_HALF_UP)
            if value > MAX_GLUCOSE_VALUE:
                raise serializers.ValidationError(
                    {"value": "Value exceeds the supported mg/dL storage range."}
                )
            attrs["glucose_mg_dl"] = value
        elif "unit" in attrs:
            raise serializers.ValidationError({"value": "A value is required with unit."})

        if self.instance is not None and self.instance.source == GlucoseEntry.Source.DEVICE:
            raise ApiConflict(
                "DEVICE_ENTRY_READ_ONLY",
                "Device measurements cannot be edited through this endpoint.",
            )
        return attrs

    def create(self, validated_data: dict[str, Any]) -> GlucoseEntry:
        profile: AccountProfile = self.context["profile"]
        tag_ids = validated_data.pop("tag_ids", [])
        validated_data.pop("unit", None)
        validated_data["source"] = GlucoseEntry.Source.MANUAL
        with transaction.atomic():
            entry = GlucoseEntry.objects.create(user=profile, **validated_data)
            if tag_ids:
                tags = Tag.objects.filter(user=profile, id__in=tag_ids)
                GlucoseEntryTag.objects.bulk_create(
                    [GlucoseEntryTag(user=profile, glucose_entry=entry, tag=tag) for tag in tags]
                )
        return entry

    def update(self, instance: GlucoseEntry, validated_data: dict[str, Any]) -> GlucoseEntry:
        tag_ids = validated_data.pop("tag_ids", None)
        validated_data.pop("unit", None)
        validated_data.pop("source", None)
        with transaction.atomic():
            for field, value in validated_data.items():
                setattr(instance, field, value)
            if validated_data:
                instance.save()
            if tag_ids is not None:
                profile = self.context["profile"]
                tags = list(Tag.objects.filter(user=profile, id__in=tag_ids))
                GlucoseEntryTag.objects.filter(glucose_entry=instance).delete()
                GlucoseEntryTag.objects.bulk_create(
                    [GlucoseEntryTag(user=profile, glucose_entry=instance, tag=tag) for tag in tags]
                )
                getattr(instance, "_prefetched_objects_cache", {}).pop("tags", None)
        return instance

    def to_representation(self, instance: GlucoseEntry) -> dict[str, Any]:
        return super().to_representation(instance)


class GlucoseEntrySerializer(GlucoseEntryWriteSerializer):
    """Read representation that preserves the canonical database precision."""

    value = serializers.DecimalField(
        max_digits=8,
        decimal_places=3,
        help_text="Canonical measurement in mg/dL, with up to three fractional digits.",
        source="glucose_mg_dl",
        coerce_to_string=False,
        read_only=True,
    )

    class Meta(GlucoseEntryWriteSerializer.Meta):
        read_only_fields = tuple(GlucoseEntryWriteSerializer.Meta.fields)


class GlucoseEntryPageSerializer(serializers.Serializer):
    items = GlucoseEntrySerializer(many=True)
    next_cursor = serializers.CharField(allow_null=True)


class ApiErrorSerializer(serializers.Serializer):
    code = serializers.CharField()
    message = serializers.CharField()
    details = serializers.JSONField()


class ApiErrorEnvelopeSerializer(serializers.Serializer):
    error = ApiErrorSerializer()


def create_tag(profile: AccountProfile, name: str) -> Tag:
    display_name = name.strip()
    normalized_name = display_name.casefold()
    try:
        with transaction.atomic():
            AccountProfile.objects.select_for_update().get(pk=profile.pk)
            existing = Tag.objects.filter(
                user=profile,
                normalized_name=normalized_name,
            ).first()
            if existing is not None:
                raise ApiConflict(
                    "TAG_ALREADY_EXISTS",
                    "A tag with this name already exists.",
                    {"id": str(existing.id), "archived": existing.archived_at is not None},
                )
            active_count = Tag.objects.filter(
                user=profile,
                archived_at__isnull=True,
            ).count()
            if active_count >= 30:
                raise ApiConflict(
                    "TAG_LIMIT_REACHED",
                    "The account already has the maximum number of active tags.",
                    {"max_active_tags": 30},
                )
            return Tag.objects.create(
                user=profile,
                name=display_name,
                normalized_name=normalized_name,
            )
    except IntegrityError as error:
        existing = Tag.objects.filter(
            user=profile,
            normalized_name=normalized_name,
        ).first()
        if existing is not None:
            raise ApiConflict(
                "TAG_ALREADY_EXISTS",
                "A tag with this name already exists.",
                {"id": str(existing.id), "archived": existing.archived_at is not None},
            ) from error
        raise


def normalize_tag_name(value: str) -> str:
    return value.strip().casefold()
