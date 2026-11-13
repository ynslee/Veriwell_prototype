"""Local provider revisions and private custom foods; refreshes never mutate a revision."""

import json
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from django.db import transaction
from django.utils import timezone

from meals.errors import MealError
from meals.models import (
    Food,
    FoodBarcode,
    FoodDataset,
    FoodNutrient,
    FoodProvider,
    FoodSourceRecord,
    NutrientComponent,
    PortionDefinition,
)
from meals.providers.base import fingerprint, iso
from meals.validation import QUANTUM, source_decimal


def number(value: Decimal | str | None) -> str | None:
    if value is None:
        return None
    result = Decimal(value).quantize(QUANTUM, rounding=ROUND_HALF_UP)
    return format(result, "f").rstrip("0").rstrip(".") if result else "0"


def component_data(component: NutrientComponent) -> dict[str, Any]:
    return {
        name: getattr(component, name)
        for name in (
            "code",
            "name",
            "definition",
            "tag_system",
            "tag",
            "unit",
            "dictionary_version",
        )
    }


def trace(record: FoodSourceRecord) -> dict[str, Any]:
    dataset = record.dataset
    return {
        "provider_slug": dataset.provider.slug,
        "provider_food_id": record.provider_food_id,
        "dataset_key": dataset.dataset_key,
        "data_type": dataset.data_type,
        "dataset_version": dataset.version,
        "retrieved_at": iso(record.retrieved_at),
        "licence_id": dataset.licence_id,
        "licence_url": dataset.licence_url,
        "attribution_text": dataset.attribution_text,
        "licence_terms_sha256": dataset.licence_terms_sha256,
        "mapping_version": record.mapping_version,
        "raw_payload_sha256": record.raw_sha256,
        "component_catalogue_sha256": record.component_catalogue_sha256,
    }


def definition_data(definition: PortionDefinition) -> dict[str, Any]:
    return {
        "id": str(definition.id),
        "code": definition.code,
        "kind": definition.kind,
        "label": definition.label,
        "quantity": number(definition.quantity),
        "unit": definition.unit,
        "grams": number(definition.grams),
        "millilitres": number(definition.millilitres),
        "estimated": definition.estimated,
        "provenance": definition.provenance,
    }


def current_record(food: Food) -> FoodSourceRecord:
    record = food.current_source_record
    if record is None or record.sealed_at is None:
        raise MealError("SOURCE_UNAVAILABLE", "Food has no complete source revision.")
    return record


def food_data(record: FoodSourceRecord) -> dict[str, Any]:
    values = list(record.foodnutrient_set.select_related("component").order_by("component__code"))
    known = [row.component.code for row in values if row.status in {"known", "estimated"}]
    return {
        "id": str(record.food_id),
        "source_record_id": str(record.id),
        "name": record.name,
        "localized_names": record.food.localized_names,
        "source": trace(record),
        "basis_quantity": "100",
        "basis_unit": record.basis_unit,
        "nutrients": [
            {
                "component": component_data(row.component),
                "value_per_100": number(row.value),
                "status": row.status,
                "missing_reason": row.missing_reason,
                "source_metadata": row.source_metadata,
            }
            for row in values
        ],
        "portions": [definition_data(row) for row in record.portiondefinition_set.order_by("code")],
        "gtin14s": list(record.foodbarcode_set.values_list("gtin14", flat=True)),
        "package_size": record.raw_payload.get("_package_size"),
        "density_g_per_ml": number(record.density_g_per_ml),
        "preparation": record.preparation,
        "quality_flags": record.quality_flags,
        "completeness": {
            "required_component_codes": [r.component.code for r in values],
            "policy_version": "core-1",
            "known_component_codes": known,
            "missing_component_codes": [r.component.code for r in values if r.value is None],
            "estimated_component_codes": [
                r.component.code for r in values if r.status == "estimated"
            ],
        },
        "deleted_at": iso(record.food.deleted_at) if record.food.deleted_at else None,
    }


@transaction.atomic
def persist_food(
    provider: FoodProvider,
    item: dict[str, Any],
    *,
    user: Any = None,
    existing: Food | None = None,
    retrieved_at: datetime | None = None,
) -> FoodSourceRecord:
    raw = json.loads(json.dumps(item["raw_payload"], default=str))
    raw["_package_size"] = item.get("package_size")
    # Lock stable identity; get_or_create handles a concurrent identical provider import.
    food, _ = Food.objects.get_or_create(
        provider=provider,
        provider_food_id=item["provider_food_id"],
        defaults={"user": user, "name": item["name"], "localized_names": item["localized_names"]},
    )
    food = Food.objects.select_for_update().get(pk=food.pk)
    if food.user_id != (user.public_id if user else None) or (existing and existing.id != food.id):
        raise MealError("INVALID_FOOD_OWNER", "Food ownership mismatch.")
    raw_hash = fingerprint(raw)
    previous = food.current_source_record
    if (
        previous
        and previous.raw_sha256 == raw_hash
        and previous.mapping_version == item["mapping_version"]
    ):
        return previous
    now = retrieved_at or timezone.now()
    dataset = FoodDataset.objects.create(
        provider=provider,
        dataset_key=item["dataset_key"],
        data_type=item["data_type"],
        version=item.get("dataset_version"),
        retrieved_at=now,
        licence_id=item["licence_id"],
        licence_url=item["licence_url"],
        attribution_text=item["attribution_text"],
        licence_terms_sha256=fingerprint(
            {k: item[k] for k in ("licence_id", "licence_url", "attribution_text")}
        ),
    )
    record = FoodSourceRecord.objects.create(
        food=food,
        dataset=dataset,
        provider_food_id=item["provider_food_id"],
        name=item["name"],
        retrieved_at=now,
        basis_unit=item["basis_unit"],
        raw_payload=raw,
        raw_sha256=raw_hash,
        component_catalogue_sha256=item.get("component_catalogue_sha256"),
        mapping_version=item["mapping_version"],
        quality_flags=item.get("quality_flags", []),
        density_g_per_ml=item.get("density_g_per_ml"),
        density_provenance={"kind": "user", "reference": "declared_density"}
        if item.get("density_g_per_ml")
        else None,
        preparation=item.get("preparation"),
        created_by=user.public_id if user else None,
    )
    source = trace(record)
    for component in NutrientComponent.objects.filter(retired_at__isnull=True).order_by("code"):
        nutrient = item["nutrients"].get(component.code, {})
        value = nutrient.get("value")
        state = nutrient.get("status", "known" if value is not None else "missing")
        FoodNutrient.objects.create(
            source_record=record,
            component=component,
            value=source_decimal(value).quantize(QUANTUM, rounding=ROUND_HALF_UP)
            if value is not None
            else None,
            status=state,
            missing_reason=nutrient.get("missing_reason")
            if value is not None
            else nutrient.get("missing_reason", "not_reported"),
            source_metadata={
                "trace": source,
                "original_value": nutrient.get("original_value", value),
                "original_unit": nutrient.get("original_unit", component.unit),
                "original_path": nutrient.get("path", "/unreported/" + component.code),
                "original_basis_quantity": "100",
                "original_basis_unit": record.basis_unit,
                "derivation": nutrient.get("derivation", {}),
            },
        )
    for serving in item.get("portions", []):
        PortionDefinition.objects.create(
            source_record=record,
            **serving,
            provenance={
                "kind": "user" if user else "provider",
                "reference": str(record.id),
                "version": item.get("dataset_version"),
                "retrieved_at": iso(now),
                "estimated": serving["estimated"],
                "density_g_per_ml": None,
                "density_source": None,
            },
        )
    for code in item.get("barcodes", []):
        FoodBarcode.objects.create(
            source_record=record,
            gtin14=code,
            original_code=code,
            package_metadata=item.get("package_size") or {},
        )
    record.sealed_at = timezone.now()
    record.save(update_fields=["sealed_at"])
    food.name = item["name"]
    food.localized_names = item["localized_names"]
    food.current_source_record = record
    food.save(update_fields=["name", "localized_names", "current_source_record", "updated_at"])
    return record


def private_item(data: dict[str, Any], food_id: str, revision: int) -> dict[str, Any]:
    return {
        "provider_food_id": food_id,
        "name": data["name"],
        "localized_names": {},
        "basis_unit": data["basis_unit"],
        "nutrients": {
            r["component_code"]: {
                "value": r["value_per_100"],
                "status": r["status"],
                "path": f"/nutrients/{i}/value_per_100",
                "missing_reason": r["missing_reason"],
            }
            for i, r in enumerate(data["nutrients"])
        },
        "portions": data["portions"],
        "barcodes": [],
        "package_size": None,
        "density_g_per_ml": data["density_g_per_ml"],
        "preparation": data["preparation"],
        "raw_payload": data,
        "dataset_key": "user-entered",
        "data_type": "custom",
        "dataset_version": str(revision),
        "licence_id": "private-user-data",
        "licence_url": "urn:veriwell:licence:private-user-data",
        "attribution_text": "User supplied. Not independently verified.",
        "mapping_version": "custom-v1",
    }
