import re
import unicodedata
from copy import deepcopy
from datetime import timedelta
from typing import Any
from uuid import UUID, uuid4

from django.contrib.postgres.fields import ArrayField
from django.contrib.postgres.search import TrigramStrictWordSimilarity
from django.db import transaction
from django.db.models import Case, F, Func, Q, TextField, Value, When
from django.db.models.fields.json import KeyTextTransform
from django.db.models.functions import Coalesce, Collate, Greatest, Least, Lower, NullIf, Trim
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.decorators import method_decorator
from rest_framework import serializers
from rest_framework.request import Request
from rest_framework.response import Response

from glucose.api import UserScopedAPIView
from meals import pagination
from meals.catalogue import component_data, current_record, food_data, persist_food, private_item
from meals.contract import validate
from meals.errors import MealError
from meals.models import (
    CustomFood,
    Food,
    FoodProvider,
    FoodSearchSession,
    FoodSourceRecord,
    Meal,
    MealAuditEvent,
    MealRevision,
    NutrientComponent,
    NutritionDisplayComponent,
    NutritionDisplayPreference,
    Symptom,
)
from meals.preparation import PREPARATION_CODES
from meals.providers.base import fingerprint, iso
from meals.providers.registry import adapter_for
from meals.schema import MealAutoSchema
from meals.services import (
    append_revision,
    available_symptoms,
    check_revision,
    create_meal,
    delete_meal,
    preferences,
    prepare,
    read_meal,
)
from meals.validation import gtin, timestamp, uuid


class MealAPIView(UserScopedAPIView):
    schema = MealAutoSchema()
    serializer_class = serializers.Serializer
    throttle_scope = "meal_read"

    @property
    def profile(self):
        return self.request.user.profile

    def answer(self, data: Any, status: int = 200, *, location: str | None = None) -> Response:
        response = Response(data, status=status)
        if isinstance(data, dict) and "revision" in data:
            response["ETag"] = f'"{data["revision"]}"'
        if location:
            response["Location"] = location
        response["Cache-Control"] = "private, no-store"
        return response

    def owned_meal(self, meal_id: UUID, *, deleted: bool = False, lock: bool = False) -> Meal:
        query = Meal.objects.filter(user=self.profile)
        if not deleted:
            query = query.filter(deleted_at__isnull=True)
        if lock:
            query = query.select_for_update()
        return get_object_or_404(query, id=meal_id)


def selected_sources(request: Request) -> list[FoodProvider]:
    slugs = request.query_params.get("sources")
    query = FoodProvider.objects.filter(enabled=True)
    if slugs:
        selected = slugs.split(",")
        query = query.filter(slug__in=selected)
        if query.count() != len(set(selected)):
            raise MealError("VALIDATION_ERROR", "Unknown or disabled food source.")
    return list(query.order_by("slug"))


def available_foods(profile: Any):
    return Food.objects.filter(
        Q(user__isnull=True) | Q(user=profile),
        deleted_at__isnull=True,
        current_source_record__isnull=False,
    )


FOOD_LOCALES = ("fi", "sv", "en")
FOOD_NAME_FIELDS = ("name", *(f"localized_names__{locale}" for locale in FOOD_LOCALES))


def food_name_query(query: str, lookup: str) -> Q:
    matches = Q()
    for field in FOOD_NAME_FIELDS:
        matches |= Q(**{f"{field}__{lookup}": query})
    return matches


def food_words_query(words: list[str]) -> Q:
    matches = Q()
    for field in FOOD_NAME_FIELDS:
        name_matches = Q()
        for word in words:
            name_matches &= Q(**{f"{field}__iregex": rf"\m{word}\M"})
        matches |= name_matches
    return matches


def food_name_similarity(words: list[str], name):
    # A close match for one word should not mask an unrelated word in the query.
    scores = [TrigramStrictWordSimilarity(word, name) for word in words]
    return Least(*scores) if len(scores) > 1 else scores[0]


class ProviderListView(MealAPIView):
    def get(self, request: Request) -> Response:
        return self.answer(
            {
                "items": [
                    {
                        "slug": p.slug,
                        "name": p.name,
                        "enabled": p.enabled,
                        "capabilities": p.capabilities,
                    }
                    for p in FoodProvider.objects.order_by("slug")
                ]
            }
        )


class ComponentListView(MealAPIView):
    def get(self, request: Request) -> Response:
        return self.answer(
            {
                "items": [
                    component_data(r)
                    for r in NutrientComponent.objects.filter(retired_at__isnull=True).order_by(
                        "code"
                    )
                ]
            }
        )


class FoodSearchView(MealAPIView):
    def get(self, request: Request) -> Response:
        query = request.query_params.get("q", "").strip()
        if not 2 <= len(query) <= 200:
            raise MealError("VALIDATION_ERROR", "Food query must have 2–200 characters.")
        preparation = request.query_params.get("preparation")
        if preparation is not None and preparation not in PREPARATION_CODES:
            raise MealError("VALIDATION_ERROR", "Unknown preparation method.")
        size = pagination.limit(request)
        token = pagination.cursor(request, str(self.profile.public_id))
        query_hash = pagination.scope(request, str(self.profile.public_id))
        if token:
            try:
                session = FoodSearchSession.objects.get(
                    id=token["session"],
                    user=self.profile,
                    query_sha256=query_hash,
                    expires_at__gt=timezone.now(),
                )
                offset = token["offset"]
                if not isinstance(offset, int) or offset < 0 or offset > len(session.items):
                    raise ValueError
            except (KeyError, ValueError, FoodSearchSession.DoesNotExist) as error:
                raise MealError(
                    "VALIDATION_ERROR", "Search session expired or cursor invalid."
                ) from error
        else:
            providers = selected_sources(request)
            locale = request.query_params.get("locale", "fi")
            if locale not in FOOD_LOCALES:
                raise MealError("VALIDATION_ERROR", "Supported food locales are fi, sv and en.")
            words = list(dict.fromkeys(re.findall(r"[^\W_]+", query)))
            all_words = food_words_query(words)
            lexical = food_name_query(query, "icontains") | all_words
            available = available_foods(self.profile).filter(provider__in=providers)
            failures = []
            for provider in providers:
                if (
                    provider.cache_policy.get("lookup_mode") == "local"
                    or not provider.capabilities.get("search")
                    or not provider.adapter_key.startswith("meals.providers.")
                    or available.filter(lexical, provider=provider).exists()
                ):
                    continue
                try:
                    adapter = adapter_for(provider)
                    for item in adapter.search(query, locale=locale, limit=5):
                        persist_food(provider, item)
                except MealError as error:
                    failures.append(
                        {
                            "provider_slug": provider.slug,
                            "code": "invalid_payload"
                            if error.api_code == "INVALID_PROVIDER_PAYLOAD"
                            else "unavailable",
                            "retryable": error.status_code == 503,
                        }
                    )
            available = available.select_related("current_source_record__dataset__provider")
            if preparation is not None:
                available = available.filter(
                    current_source_record__preparation__in=PREPARATION_CODES[preparation]
                )
            # Use the same name fallback as the mobile display.
            name_locales = ("en",) if locale == "en" else (locale, "en")
            display_name = Coalesce(
                *(
                    NullIf(Trim(KeyTextTransform(key, "localized_names")), Value(""))
                    for key in name_locales
                ),
                F("name"),
                output_field=TextField(),
            )
            # PostgreSQL compares arrays element by element, so later parts only break ties.
            alphabetical = Func(
                Lower(Collate(Trim(display_name), f"{locale}-x-icu")),
                Value(r"[[:space:]]*,[[:space:]]*"),
                function="REGEXP_SPLIT_TO_ARRAY",
                output_field=ArrayField(TextField()),
            )
            ranks = [
                When(food_name_query(query, "iexact"), then=Value(0)),
                When(food_name_query(query, "istartswith"), then=Value(1)),
            ]
            if words:
                ranks.append(When(all_words, then=Value(2)))
            matches = available.filter(lexical).order_by(
                Case(*ranks, default=Value(3)), alphabetical, "id"
            )
            items = [food_data(food.current_source_record) for food in matches[:500]]
            query_length = sum(map(len, words))
            if not items and query_length >= 3:
                names = [
                    F("name"),
                    *(KeyTextTransform(key, "localized_names") for key in FOOD_LOCALES),
                ]
                similarity = Greatest(*(food_name_similarity(words, name) for name in names))
                threshold = 0.5 if query_length <= 4 else 0.3
                fuzzy = (
                    available.alias(similarity=similarity)
                    .filter(similarity__gte=threshold)
                    .order_by("-similarity", alphabetical, "id")
                )
                items = [food_data(food.current_source_record) for food in fuzzy[:500]]
            if not items and failures:
                raise MealError(
                    "SOURCE_UNAVAILABLE", "Selected nutrition sources are unavailable.", status=503
                )
            session = FoodSearchSession.objects.create(
                user=self.profile,
                query_sha256=query_hash,
                items=items,
                partial=bool(failures),
                provider_failures=failures,
                expires_at=timezone.now() + timedelta(minutes=10),
            )
            offset = 0
        next_cursor = None
        if offset + size < len(session.items):
            next_cursor = pagination.encode(
                request, str(self.profile.public_id), session=str(session.id), offset=offset + size
            )
        return self.answer(
            {
                "items": session.items[offset : offset + size],
                "next_cursor": next_cursor,
                "partial": session.partial,
                "provider_failures": session.provider_failures,
            }
        )


class FoodDetailView(MealAPIView):
    def get(self, request: Request, food_id: UUID) -> Response:
        food = get_object_or_404(available_foods(self.profile), id=food_id)
        record_id = request.query_params.get("source_record_id")
        if record_id is not None:
            record_id = uuid(record_id)
        record = (
            get_object_or_404(FoodSourceRecord, id=record_id, food=food, sealed_at__isnull=False)
            if record_id
            else food.current_source_record
        )
        return self.answer(food_data(record))


class BarcodeView(MealAPIView):
    def get(self, request: Request, code: str) -> Response:
        normalized = gtin(code)
        providers = [p for p in selected_sources(request) if p.capabilities.get("barcode")]
        if not providers:
            raise MealError("BARCODE_PROVIDER_UNAVAILABLE", "No barcode provider is enabled.")
        candidates, failures = [], []
        for provider in providers:
            foods = (
                available_foods(self.profile)
                .filter(provider=provider, current_source_record__foodbarcode__gtin14=normalized)
                .distinct()
            )
            if not foods.exists() and provider.adapter_key.startswith("meals.providers."):
                try:
                    for item in adapter_for(provider).get_by_barcode(normalized, locale="en"):
                        persist_food(provider, item)
                except MealError:
                    failures.append(
                        {"provider_slug": provider.slug, "code": "unavailable", "retryable": True}
                    )
            for food in foods:
                candidates.append(food_data(food.current_source_record))
        if not candidates and len(failures) == len(providers):
            raise MealError("SOURCE_UNAVAILABLE", "Barcode providers unavailable.", status=503)
        return self.answer(
            {
                "gtin14": normalized,
                "candidates": candidates,
                "partial": bool(failures),
                "provider_failures": failures,
            }
        )


def custom_data(custom: CustomFood) -> dict[str, Any]:
    return {
        "id": str(custom.id),
        "revision": custom.revision,
        "food": food_data(current_record(custom.food)),
        "created_at": iso(custom.created_at),
        "updated_at": iso(custom.updated_at),
        "deleted_at": iso(custom.deleted_at) if custom.deleted_at else None,
    }


def validate_custom(data: dict[str, Any]) -> None:
    validate("CustomFoodWrite", data)
    codes = [r["component_code"] for r in data["nutrients"]]
    if len(set(codes)) != len(codes) or NutrientComponent.objects.filter(
        code__in=codes, retired_at__isnull=True
    ).count() != len(codes):
        raise MealError("VALIDATION_ERROR", "Duplicate or unknown nutrient codes.")
    definitions = [row["code"] for row in data["portions"]]
    if len(set(definitions)) != len(definitions):
        raise MealError("VALIDATION_ERROR", "Serving definition codes must be unique.")
    for row in data["nutrients"]:
        if (row["status"] in {"known", "estimated"}) != (row["value_per_100"] is not None):
            raise MealError("VALIDATION_ERROR", "Nutrient status and value disagree.")
        if row["value_per_100"] is None and not row["missing_reason"]:
            raise MealError("VALIDATION_ERROR", "Missing nutrients need a reason.")
    for row in data["portions"]:
        if row["grams"] is None and row["millilitres"] is None:
            raise MealError(
                "PORTION_CONVERSION_UNAVAILABLE", "Serving needs a gram or ml equivalence."
            )


class CustomFoodCollectionView(MealAPIView):
    def get(self, request: Request) -> Response:
        return self.answer(
            pagination.page(
                CustomFood.objects.filter(user=self.profile, deleted_at__isnull=True),
                request,
                str(self.profile.public_id),
                "created_at",
                custom_data,
            )
        )

    def post(self, request: Request) -> Response:
        validate_custom(request.data)
        provider = get_object_or_404(FoodProvider, slug="user-entered", enabled=True)
        record = persist_food(
            provider, private_item(request.data, str(uuid4()), 1), user=self.profile
        )
        custom = CustomFood.objects.create(
            user=self.profile, food=record.food, updated_by=self.profile.public_id
        )
        return self.answer(custom_data(custom), 201, location=f"/api/v1/custom-foods/{custom.id}")


class CustomFoodDetailView(MealAPIView):
    def get_object(self, custom_id: UUID, *, deleted: bool = False) -> CustomFood:
        query = CustomFood.objects.filter(user=self.profile).select_for_update()
        if not deleted:
            query = query.filter(deleted_at__isnull=True)
        return get_object_or_404(query, id=custom_id)

    def get(self, request: Request, custom_id: UUID) -> Response:
        return self.answer(custom_data(self.get_object(custom_id)))

    def patch(self, request: Request, custom_id: UUID) -> Response:
        validate("CustomFoodPatch", request.data)
        custom = self.get_object(custom_id)
        check_revision(request.headers.get("If-Match"), custom.revision)
        old = current_record(custom.food).raw_payload
        data = {
            key: deepcopy(old[key])
            for key in (
                "name",
                "basis_unit",
                "nutrients",
                "portions",
                "density_g_per_ml",
                "preparation",
            )
        }
        data.update(request.data)
        validate_custom(data)
        persist_food(
            custom.food.provider,
            private_item(data, custom.food.provider_food_id, custom.revision + 1),
            user=self.profile,
            existing=custom.food,
        )
        custom.revision += 1
        custom.updated_by = self.profile.public_id
        custom.save(update_fields=["revision", "updated_by", "updated_at"])
        custom.food.refresh_from_db()
        return self.answer(custom_data(custom))

    def delete(self, request: Request, custom_id: UUID) -> Response:
        custom = self.get_object(custom_id, deleted=True)
        if not custom.deleted_at:
            check_revision(request.headers.get("If-Match"), custom.revision)
            custom.deleted_at = timezone.now()
            custom.save(update_fields=["deleted_at", "updated_at"])
            Food.objects.filter(id=custom.food_id).update(deleted_at=custom.deleted_at)
        return Response(status=204)


class MealPreviewView(MealAPIView):
    throttle_scope = "meal_write"

    def post(self, request: Request) -> Response:
        prepared = prepare(self.profile, request.data)
        return self.answer(
            {
                "input_hash": fingerprint(
                    {
                        "input": request.data,
                        "version": prepared["nutrition"]["derivation"]["algorithm_version"],
                    }
                ),
                "calculated_at": iso(timezone.now()),
                "ingredients": prepared["ingredients"],
                "nutrition": prepared["nutrition"],
            }
        )


class MealCollectionView(MealAPIView):
    throttle_scope = "meal_write"

    def get(self, request: Request) -> Response:
        query = Meal.objects.filter(user=self.profile, deleted_at__isnull=True)
        lower = timestamp(request.query_params["from"]) if "from" in request.query_params else None
        upper = timestamp(request.query_params["to"]) if "to" in request.query_params else None
        if lower and upper and lower >= upper:
            raise MealError("VALIDATION_ERROR", "Range end must follow its start.")
        if lower:
            query = query.filter(logged_at__gte=lower)
        if upper:
            query = query.filter(logged_at__lt=upper)
        return self.answer(
            pagination.page(query, request, str(self.profile.public_id), "logged_at", read_meal)
        )

    def post(self, request: Request) -> Response:
        result = create_meal(self.profile, request.data, request.headers.get("Idempotency-Key"))
        return self.answer(result, 201, location=f"/api/v1/meals/{result['id']}")


@method_decorator(transaction.non_atomic_requests, name="dispatch")
class MealDetailView(MealAPIView):
    throttle_scope = "meal_write"

    def dispatch(self, request, *args, **kwargs):
        if request.method == "DELETE":
            return super().dispatch(request, *args, **kwargs)
        # Preserve transactional RLS/auth behavior for detail reads and edits.
        with transaction.atomic():
            return super().dispatch(request, *args, **kwargs)

    def get(self, request: Request, meal_id: UUID) -> Response:
        return self.answer(read_meal(self.owned_meal(meal_id)))

    def patch(self, request: Request, meal_id: UUID) -> Response:
        meal = self.owned_meal(meal_id, lock=True)
        check_revision(request.headers.get("If-Match"), meal.current_revision)
        prepared = prepare(self.profile, request.data, previous=read_meal(meal))
        return self.answer(
            append_revision(
                meal,
                prepared,
                action="edited",
                changed_paths=list(request.data),
                reason=request.data.get("change_reason"),
            )
        )

    def delete(self, request: Request, meal_id: UUID) -> Response:
        delete_meal(self.profile, meal_id, request.headers.get("If-Match"))
        return Response(status=204)


@method_decorator(transaction.non_atomic_requests, name="dispatch")
class MealCopyView(MealAPIView):
    throttle_scope = "meal_write"

    def post(self, request: Request, meal_id: UUID) -> Response:
        from meals.copying import copy_meal

        result = copy_meal(
            self.profile,
            meal_id,
            request.data,
            request.headers.get("If-Match"),
            request.headers.get("Idempotency-Key"),
        )
        return self.answer(result, 201, location=f"/api/v1/meals/{result['id']}")


def revision_data(row: MealRevision) -> dict[str, Any]:
    event = MealAuditEvent.objects.get(meal=row.meal, after_revision=row.number)
    return {
        "meal": read_meal(row.meal, row.number),
        "action": row.action,
        "actor_id": str(row.actor_id),
        "saved_at": iso(row.created_at),
        "change_reason": row.change_reason,
        "changed_paths": event.changed_paths,
    }


class MealRevisionsView(MealAPIView):
    def get(self, request: Request, meal_id: UUID) -> Response:
        meal = self.owned_meal(meal_id)
        return self.answer(
            pagination.page(
                MealRevision.objects.filter(meal=meal),
                request,
                str(self.profile.public_id),
                "number",
                revision_data,
            )
        )


class MealRevisionView(MealAPIView):
    def get(self, request: Request, meal_id: UUID, revision: int) -> Response:
        meal = self.owned_meal(meal_id)
        return self.answer(
            revision_data(get_object_or_404(MealRevision, meal=meal, number=revision))
        )


class SymptomsView(MealAPIView):
    def get(self, request: Request) -> Response:
        include = request.query_params.get("include_retired", "false")
        if include not in {"true", "false"}:
            raise MealError("VALIDATION_ERROR", "include_retired must be true or false.")
        rows = available_symptoms(self.profile).order_by("code")
        if include == "false":
            rows = rows.filter(retired_at__isnull=True)
        return self.answer({"items": [self.symptom_data(row) for row in rows]})

    def post(self, request: Request) -> Response:
        body = validate("SymptomWrite", request.data)
        name = " ".join(unicodedata.normalize("NFKC", body["name"]).split())
        if not 1 <= len(name) <= 80 or any(unicodedata.category(char) == "Cc" for char in name):
            raise MealError("VALIDATION_ERROR", "Enter a symptom name of 1–80 characters.")
        symptom, created = Symptom.objects.get_or_create(
            user=self.profile,
            normalized_name=name.casefold(),
            defaults={
                "code": f"custom-{uuid4()}",
                "localized_labels": {"en": name},
                "vocabulary_version": "user-1",
            },
        )
        return self.answer(self.symptom_data(symptom), 201 if created else 200)

    @staticmethod
    def symptom_data(symptom: Symptom) -> dict[str, Any]:
        return {
            "code": symptom.code,
            "localized_labels": symptom.localized_labels,
            "vocabulary_version": symptom.vocabulary_version,
            "retired_at": iso(symptom.retired_at) if symptom.retired_at else None,
        }


class DisplayPreferencesView(MealAPIView):
    def get(self, request: Request) -> Response:
        return self.answer(preferences(self.profile))

    def put(self, request: Request) -> Response:
        validate("DisplayPreferencesWrite", request.data)
        # Serializes first-write races without a process-local lock.
        from accounts.models import AccountProfile

        AccountProfile.objects.select_for_update().get(pk=self.profile.pk)
        previous = preferences(self.profile)
        check_revision(request.headers.get("If-Match"), previous["revision"])
        codes = request.data["component_codes"]
        components = {
            r.code: r
            for r in NutrientComponent.objects.filter(code__in=codes, retired_at__isnull=True)
        }
        if len(components) != len(codes):
            raise MealError("VALIDATION_ERROR", "Unknown component code.")
        pref, _ = NutritionDisplayPreference.objects.update_or_create(
            user=self.profile,
            defaults={
                **{k: v for k, v in request.data.items() if k != "component_codes"},
                "revision": previous["revision"] + 1,
            },
        )
        pref.nutritiondisplaycomponent_set.all().delete()
        for position, code in enumerate(codes):
            NutritionDisplayComponent.objects.create(
                user=self.profile, preference=pref, component=components[code], position=position
            )
        return self.answer(preferences(self.profile))
