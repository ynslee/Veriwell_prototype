"""Transactional meal lifecycle. Source lookup and calculations are explicit boundaries."""

import re
from copy import deepcopy
from datetime import timedelta
from typing import Any
from uuid import uuid4

from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone

from accounts.models import AccountProfile
from common.log_dates import log_date_too_old
from images.models import Image
from images.services import owner_transaction
from images.services.meals import (
    attach_images,
    enqueue_image_deletion,
    enqueue_meal_image_deletion,
    purge_image_deletions,
    validate_image_ids,
)
from images.services.results import meal_results
from meals.calculations import ingredient_snapshot, summary
from meals.catalogue import food_data, number
from meals.contract import validate
from meals.errors import MealError
from meals.models import (
    FoodSourceRecord,
    IngredientNutrientSnapshot,
    Meal,
    MealAuditEvent,
    MealDerivation,
    MealIdempotencyKey,
    MealIngredient,
    MealNutrientSnapshot,
    MealRevision,
    MealSymptom,
    NutrientComponent,
    NutritionDisplayPreference,
    Symptom,
)
from meals.providers.base import fingerprint, iso
from meals.validation import gtin, timestamp, timezone_name, uuid

DEFAULT_CHOICES = {
    "component_codes": ["ENERC", "CHOAVL", "PROT", "FAT"],
    "show_macro_split": True,
    "show_gi": True,
    "show_ingredient_breakdown": True,
    "energy_unit": "kcal",
}


def available_symptoms(profile: AccountProfile):
    return Symptom.objects.filter(Q(user=profile) | Q(user__isnull=True))


def preferences(profile: AccountProfile) -> dict[str, Any]:
    pref = NutritionDisplayPreference.objects.filter(user=profile).first()
    if pref is None:
        return {**deepcopy(DEFAULT_CHOICES), "revision": 1, "updated_at": None}
    return {
        "component_codes": list(
            pref.nutritiondisplaycomponent_set.order_by("position").values_list(
                "component__code", flat=True
            )
        ),
        **{
            name: getattr(pref, name)
            for name in ("show_macro_split", "show_gi", "show_ingredient_breakdown", "energy_unit")
        },
        "revision": pref.revision,
        "updated_at": iso(pref.updated_at),
    }


def check_revision(header: str | None, actual: int) -> None:
    if header is None:
        raise MealError("PRECONDITION_REQUIRED", "If-Match is required.", status=428)
    if not re.fullmatch(r'"[1-9][0-9]*"', header):
        raise MealError("VALIDATION_ERROR", "Use a quoted integer revision in If-Match.")
    if int(header[1:-1]) != actual:
        raise MealError(
            "REVISION_CONFLICT", "This resource has changed. Refresh before editing.", status=412
        )


def prepare(
    profile: AccountProfile, data: dict[str, Any], *, previous: dict[str, Any] | None = None
) -> dict[str, Any]:
    validate("MealPatch" if previous else "MealCreate", data)
    if data.get("analysis_reviews"):
        raise MealError("FEATURE_DEFERRED", "Recognition entry is deferred.")
    image_ids = validate_image_ids(
        profile, data.get("image_ids", previous["image_ids"] if previous else [])
    )
    keys = ("name", "logged_at", "timezone", "meal_type", "notes", "symptoms_answer")
    fields = {key: data[key] if key in data else (previous or {})[key] for key in keys}
    if previous and "logged_at" in data:
        logged_at = timestamp(fields["logged_at"])
        if logged_at != timestamp(previous["logged_at"]) and log_date_too_old(logged_at):
            raise MealError("VALIDATION_ERROR", "Choose a date within the past five years.")
    fields["name"] = fields["name"].strip()
    if not fields["name"]:
        raise MealError("VALIDATION_ERROR", "Meal name cannot be blank.")
    timezone_name(fields["timezone"])
    old_entries = {r["entry_id"]: r for r in previous["ingredients"]} if previous else {}
    inputs = data.get(
        "ingredients", [{"entry_id": key, "reuse_snapshot": True} for key in old_entries]
    )
    entries = []
    seen = set()
    all_reused = True
    for entry in inputs:
        logical_id = uuid(entry["entry_id"])
        entry = {**entry, "entry_id": logical_id}
        if logical_id in seen:
            raise MealError("VALIDATION_ERROR", "Duplicate ingredient entry ID.")
        seen.add(logical_id)
        if entry.get("reuse_snapshot"):
            if logical_id not in old_entries:
                raise MealError(
                    "VALIDATION_ERROR", "Cannot reuse an entry outside the current revision."
                )
            frozen = deepcopy(old_entries[logical_id])
            frozen["id"] = str(uuid4())
            for nutrient in frozen["nutrients"]:
                nutrient["id"] = str(uuid4())
            entries.append(frozen)
            continue
        all_reused = False
        if entry["origin"] == "llm_suggestion" or entry["suggestion_id"] is not None:
            raise MealError("FEATURE_DEFERRED", "Recognition provenance is not accepted yet.")
        record = get_object_or_404(
            FoodSourceRecord.objects.select_related("food", "dataset__provider"),
            id=entry["source_record_id"],
            sealed_at__isnull=False,
            food__deleted_at__isnull=True,
        )
        if record.food.user_id is not None and record.food.user_id != profile.public_id:
            raise MealError("NOT_FOUND", "Food not found.", status=404)
        if not record.dataset.provider.enabled:
            raise MealError("SOURCE_UNAVAILABLE", "This provider is disabled for new entries.")
        is_custom = record.food.user_id is not None
        if (entry["origin"] == "custom") != is_custom:
            raise MealError(
                "VALIDATION_ERROR", "Ingredient origin does not match the selected food."
            )
        if entry["origin"] == "barcode":
            if entry["scanned_gtin"] is None:
                raise MealError("VALIDATION_ERROR", "Barcode origin needs a GTIN.")
            entry = {**entry, "scanned_gtin": gtin(entry["scanned_gtin"])}
            if not record.foodbarcode_set.filter(gtin14=entry["scanned_gtin"]).exists():
                raise MealError("VALIDATION_ERROR", "GTIN does not match this source record.")
        elif entry["scanned_gtin"] is not None:
            raise MealError("VALIDATION_ERROR", "Only barcode entries may carry a scanned GTIN.")
        entries.append(ingredient_snapshot(entry, food_data(record)))
    if not entries:
        raise MealError("VALIDATION_ERROR", "A meal needs at least one ingredient.")
    selected = data.get("symptoms", previous["symptoms"] if previous else [])
    codes = [r["symptom_code"] for r in selected]
    if len(set(codes)) != len(codes):
        raise MealError("VALIDATION_ERROR", "Select each symptom once.")
    if (fields["symptoms_answer"] == "reported") != bool(codes):
        raise MealError("VALIDATION_ERROR", "Symptom answer and selected codes disagree.")
    old_symptoms = {r["symptom_code"]: r for r in previous["symptoms"]} if previous else {}
    observations = []
    for code in codes:
        if code in old_symptoms:
            observations.append(deepcopy(old_symptoms[code]))
            continue
        symptom = get_object_or_404(
            available_symptoms(profile), code=code, retired_at__isnull=True
        )
        observations.append(
            {
                "symptom_code": code,
                "label_snapshot": symptom.localized_labels,
                "vocabulary_version": symptom.vocabulary_version,
            }
        )
    if previous and all_reused and seen == set(old_entries):
        nutrition = deepcopy(previous["nutrition"])
        nutrition["derivation"]["input_snapshot_ids"] = [
            r["id"] for e in entries for r in e["nutrients"]
        ]
    else:
        nutrition = summary(entries, energy_unit=preferences(profile)["energy_unit"])
    return {
        **fields,
        "symptoms": observations,
        "ingredients": entries,
        "nutrition": nutrition,
        "image_ids": image_ids,
        "analysis_name_reviews": [],
        "suggestion_reviews": [],
    }


def read_meal(meal: Meal, number_: int | None = None) -> dict[str, Any]:
    rev = get_object_or_404(MealRevision, meal=meal, number=number_ or meal.current_revision)
    entries = []
    for entry in rev.mealingredient_set.order_by("position"):
        nutrients = [
            {
                "id": str(row.id),
                "component": row.component_snapshot,
                "per_100_value": number(row.per_100_value),
                "value": number(row.value),
                "status": row.status,
                "missing_reason": row.missing_reason,
                "provenance": row.provenance,
                "calculation_version": row.calculation_version,
            }
            for row in entry.ingredientnutrientsnapshot_set.order_by("component_snapshot__code")
        ]
        entries.append(
            {
                "id": str(entry.id),
                "entry_id": str(entry.entry_id),
                "food_id": str(entry.food_id) if entry.food_id else None,
                "source_record_id": str(entry.source_record_id) if entry.source_record_id else None,
                **{
                    key: getattr(entry, key)
                    for key in ("name", "cooking_method", "cooking_note", "origin", "scanned_gtin")
                },
                "suggestion_id": None,
                "source": entry.source_snapshot,
                "portion": entry.portion_snapshot,
                "gi_input": entry.gi_snapshot,
                "nutrients": nutrients,
            }
        )
    totals = [
        {
            "component": row.component_snapshot,
            "value": number(row.value),
            "known_subtotal": number(row.known_subtotal),
            "known_entries": row.known_entries,
            "total_entries": row.total_entries,
            "completeness": row.completeness,
            "estimated": row.estimated,
            "missing_entry_ids": row.missing_entry_ids,
            "calculation_version": row.calculation_version,
        }
        for row in rev.mealnutrientsnapshot_set.order_by("component_snapshot__code")
    ]
    derivation = rev.mealderivation
    return {
        "id": str(meal.id),
        "revision": rev.number,
        "name": rev.name,
        "logged_at": iso(rev.logged_at),
        "timezone": rev.timezone,
        "meal_type": rev.meal_type,
        "notes": rev.notes,
        "symptoms_answer": rev.symptoms_answer,
        "symptoms": [
            {
                "symptom_code": r.symptom.code,
                "label_snapshot": r.label_snapshot,
                "vocabulary_version": r.vocabulary_version,
            }
            for r in rev.mealsymptom_set.select_related("symptom").order_by("symptom__code")
        ],
        "ingredients": entries,
        "image_ids": list(rev.image_ids),
        "image_analysis_results": meal_results(meal, rev.image_ids),
        "analysis_name_reviews": [],
        "suggestion_reviews": [],
        "nutrition": {
            **derivation.outputs,
            "nutrients": totals,
            "derivation": {
                "algorithm_version": derivation.algorithm_version,
                "algorithm_sha256": derivation.algorithm_sha256,
                "decimal_policy": derivation.decimal_policy,
                "input_snapshot_ids": derivation.input_snapshot_ids,
            },
        },
        "created_at": iso(meal.created_at),
        "updated_at": iso(rev.created_at),
        "deleted_at": iso(meal.deleted_at) if meal.deleted_at else None,
    }


def append_revision(
    meal: Meal,
    prepared: dict[str, Any],
    *,
    action: str,
    changed_paths: list[str],
    reason: str | None = None,
) -> dict[str, Any]:
    previous = meal.current_revision if action != "created" else None
    number_ = 1 if action == "created" else meal.current_revision + 1
    previous_images = (
        MealRevision.objects.get(meal=meal, number=previous).image_ids if previous else []
    )
    attach_images(meal, prepared["image_ids"])
    if action == "edited":
        removed = set(previous_images) - set(prepared["image_ids"])
        enqueue_image_deletion(
            list(Image.objects.select_for_update().filter(meal=meal, pk__in=removed).order_by("id"))
        )
    rev = MealRevision.objects.create(
        user=meal.user,
        meal=meal,
        number=number_,
        name=prepared["name"],
        logged_at=prepared["logged_at"],
        timezone=prepared["timezone"],
        meal_type=prepared["meal_type"],
        notes=prepared["notes"],
        symptoms_answer=prepared["symptoms_answer"],
        action=action,
        actor_id=meal.user_id,
        change_reason=reason,
        image_ids=prepared["image_ids"],
    )
    components = {r.code: r for r in NutrientComponent.objects.all()}
    for position, frozen in enumerate(prepared["ingredients"]):
        entry = MealIngredient.objects.create(
            id=frozen["id"],
            user=meal.user,
            revision=rev,
            entry_id=frozen["entry_id"],
            position=position,
            food_id=frozen["food_id"],
            source_record_id=frozen["source_record_id"],
            name=frozen["name"],
            cooking_method=frozen["cooking_method"],
            cooking_note=frozen["cooking_note"],
            origin=frozen["origin"],
            scanned_gtin=frozen["scanned_gtin"],
            source_snapshot=frozen["source"],
            portion_snapshot=frozen["portion"],
            gi_snapshot=frozen["gi_input"],
        )
        for row in frozen["nutrients"]:
            IngredientNutrientSnapshot.objects.create(
                id=row["id"],
                user=meal.user,
                ingredient=entry,
                component=components[row["component"]["code"]],
                component_snapshot=row["component"],
                per_100_value=row["per_100_value"],
                value=row["value"],
                status=row["status"],
                missing_reason=row["missing_reason"],
                provenance=row["provenance"],
                calculation_version=row["calculation_version"],
            )
    for row in prepared["nutrition"]["nutrients"]:
        MealNutrientSnapshot.objects.create(
            user=meal.user,
            revision=rev,
            component=components[row["component"]["code"]],
            component_snapshot=row["component"],
            **{
                key: row[key]
                for key in (
                    "value",
                    "known_subtotal",
                    "known_entries",
                    "total_entries",
                    "completeness",
                    "estimated",
                    "missing_entry_ids",
                    "calculation_version",
                )
            },
        )
    derivation = prepared["nutrition"]["derivation"]
    MealDerivation.objects.create(
        user=meal.user,
        revision=rev,
        **derivation,
        outputs={
            k: v for k, v in prepared["nutrition"].items() if k not in {"nutrients", "derivation"}
        },
    )
    for observation in prepared["symptoms"]:
        MealSymptom.objects.create(
            user=meal.user,
            revision=rev,
            symptom=available_symptoms(meal.user).get(code=observation["symptom_code"]),
            label_snapshot=observation["label_snapshot"],
            vocabulary_version=observation["vocabulary_version"],
        )
    rev.sealed_at = timezone.now()
    rev.save(update_fields=["sealed_at"])
    meal.current_revision = number_
    meal.logged_at = prepared["logged_at"]
    if action == "deleted":
        meal.deleted_at = timezone.now()
    meal.save(update_fields=["current_revision", "logged_at", "deleted_at", "updated_at"])
    MealAuditEvent.objects.create(
        user=meal.user,
        meal=meal,
        actor_kind="user",
        actor_id=str(meal.user_id),
        action=action,
        before_revision=previous,
        after_revision=number_,
        changed_paths=changed_paths,
        request_id=uuid4(),
    )
    return read_meal(meal)


@transaction.atomic
def create_meal(profile: AccountProfile, data: dict[str, Any], key: str | None) -> dict[str, Any]:
    if not key or not re.fullmatch(r"[A-Za-z0-9._:-]{1,128}", key):
        raise MealError("VALIDATION_ERROR", "A valid Idempotency-Key is required.")
    validate("MealCreate", data)
    AccountProfile.objects.select_for_update().get(pk=profile.pk)
    key_hash, body_hash = fingerprint("POST/meals:" + key), fingerprint(data)
    existing = MealIdempotencyKey.objects.filter(user=profile, key_sha256=key_hash).first()
    if existing and existing.expires_at > timezone.now():
        if existing.request_sha256 != body_hash:
            raise MealError(
                "IDEMPOTENCY_MISMATCH", "Key was used with a different request.", status=409
            )
        if existing.meal.deleted_at:
            raise MealError("RESOURCE_DELETED", "The created meal has been deleted.", status=409)
        return existing.response_body
    if existing:
        existing.delete()
    if log_date_too_old(timestamp(data["logged_at"])):
        raise MealError("VALIDATION_ERROR", "Choose a date within the past five years.")
    prepared = prepare(profile, data)
    meal = Meal.objects.create(user=profile, logged_at=data["logged_at"])
    result = append_revision(meal, prepared, action="created", changed_paths=list(data))
    MealIdempotencyKey.objects.create(
        user=profile,
        key_sha256=key_hash,
        request_sha256=body_hash,
        meal=meal,
        response_body=result,
        expires_at=timezone.now() + timedelta(hours=24),
    )
    return result


def delete_meal(profile, meal_id, revision_header):
    # Commit access revocation and cleanup jobs before touching object storage.
    with owner_transaction(profile):
        meal = get_object_or_404(Meal.objects.select_for_update(), user=profile, pk=meal_id)
        if meal.deleted_at is None:
            check_revision(revision_header, meal.current_revision)
            prepared = prepare(
                profile, {"change_reason": "User deleted meal"}, previous=read_meal(meal)
            )
            append_revision(meal, prepared, action="deleted", changed_paths=["deleted_at"])
        enqueue_meal_image_deletion(meal)
    # If storage fails, return 503 with the jobs intact. Repeated DELETE retries them.
    purge_image_deletions(profile, meal_id)
