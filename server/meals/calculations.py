"""Pure Decimal calculations from pinned source data; no provider calls or writes."""

from copy import deepcopy
from decimal import ROUND_HALF_UP, Decimal, localcontext
from typing import Any
from uuid import uuid4

from meals.catalogue import number
from meals.errors import MealError
from meals.providers.base import fingerprint
from meals.validation import QUANTUM, decimal, object_fields, reject, uuid

VERSION = "nutrition-v1"
MACRO_VERSION = "macro-weight-v1"
ALGORITHM = (
    "portion=per100*basis/100; totals=complete-only; "
    "macro=grams/sum(CHOAVL,PROT,FAT)*100; GI=unavailable; round=half-up-8"
)


def quantize(value: Decimal) -> Decimal:
    with localcontext() as ctx:
        ctx.prec = 50
        if not value.is_finite() or value < 0 or value >= Decimal("1000000000000"):
            reject("Calculated nutrient/portion exceeds supported precision.")
        return value.quantize(QUANTUM, rounding=ROUND_HALF_UP)


def measured(data: dict[str, Any]) -> tuple[Decimal | None, Decimal | None]:
    object_fields(data, {"kind", "quantity", "unit"}, {"kind", "quantity", "unit"})
    if data["kind"] != "measured" or data["unit"] not in {"g", "kg", "ml", "dl", "l"}:
        reject("Unsupported measured portion unit.")
    amount = decimal(data["quantity"], positive=True)
    factor = {"g": 1, "kg": 1000, "ml": 1, "dl": 100, "l": 1000}[data["unit"]]
    amount = quantize(amount * factor)
    return (amount, None) if data["unit"] in {"g", "kg"} else (None, amount)


def resolve_portion(food: dict[str, Any], data: dict[str, Any]) -> dict[str, Any]:
    definition = None
    if data.get("kind") == "defined":
        object_fields(
            data,
            {"kind", "quantity", "definition_id", "measured_override"},
            {"kind", "quantity", "definition_id"},
        )
        count = decimal(data["quantity"], positive=True)
        definition = next(
            (r for r in food["portions"] if r["id"] == uuid(data["definition_id"])), None
        )
        if definition is None:
            reject("Serving definition does not belong to this food revision.")
        # A definition's gramWeight corresponds to its declared quantity; selection
        # multiplier means one whole definition, not one unit of its description.
        grams = quantize(Decimal(definition["grams"]) * count) if definition["grams"] else None
        volume = (
            quantize(Decimal(definition["millilitres"]) * count)
            if definition["millilitres"]
            else None
        )
        evidence = deepcopy(definition["provenance"])
        estimated = definition["estimated"]
        if "measured_override" in data:
            grams, volume = measured(data["measured_override"])
            evidence = {**evidence, "kind": "user", "reference": "measured_override"}
    else:
        grams, volume = measured(data)
        estimated = False
        evidence = {
            "kind": "exact_unit",
            "reference": "SI-unit-conversion-v1",
            "version": "1",
            "retrieved_at": None,
            "estimated": False,
            "density_g_per_ml": None,
            "density_source": None,
        }
    density = Decimal(food["density_g_per_ml"]) if food["density_g_per_ml"] else None
    if density:
        if grams is None:
            if volume is None:
                reject("Portion has no mass or volume.")
            grams = quantize(volume * density)
        elif volume is None:
            with localcontext() as ctx:
                ctx.prec = 50
                volume = quantize(grams / density)
        evidence = {
            **evidence,
            "density_g_per_ml": number(density),
            "density_source": food["source_record_id"],
        }
        estimated = True
    basis = grams if food["basis_unit"] == "g" else volume
    if basis is not None and basis <= 0:
        reject("Resolved portion is below supported precision.")
    if basis is None:
        raise MealError(
            "PORTION_CONVERSION_UNAVAILABLE", "This food needs a sourced mass/volume conversion."
        )
    return {
        "input": deepcopy(data),
        "definition_snapshot": deepcopy(definition),
        "grams": number(grams),
        "millilitres": number(volume),
        "basis_unit": food["basis_unit"],
        "resolved_basis_quantity": number(basis),
        "estimated": estimated,
        "conversion": {**evidence, "estimated": estimated},
    }


def ingredient_snapshot(entry: dict[str, Any], food: dict[str, Any]) -> dict[str, Any]:
    portion = resolve_portion(food, entry["portion"])
    nutrients = []
    for row in food["nutrients"]:
        value = None
        if row["value_per_100"] is not None:
            with localcontext() as ctx:
                ctx.prec = 50
                value = quantize(
                    Decimal(row["value_per_100"])
                    * Decimal(portion["resolved_basis_quantity"])
                    / 100
                )
        nutrients.append(
            {
                "id": str(uuid4()),
                "component": deepcopy(row["component"]),
                "per_100_value": row["value_per_100"],
                "value": number(value),
                "status": "estimated"
                if value is not None and portion["estimated"]
                else row["status"],
                "missing_reason": row["missing_reason"],
                "provenance": deepcopy(row["source_metadata"]),
                "calculation_version": VERSION,
            }
        )
    return {
        "id": str(uuid4()),
        "entry_id": entry["entry_id"],
        "food_id": food["id"],
        "source_record_id": food["source_record_id"],
        "name": food["name"],
        "cooking_method": entry["cooking_method"],
        "cooking_note": entry["cooking_note"],
        "origin": entry["origin"],
        "scanned_gtin": entry["scanned_gtin"],
        "suggestion_id": None,
        "source": deepcopy(food["source"]),
        "portion": portion,
        "gi_input": {
            "status": "unavailable",
            "value": None,
            "reference_scale": None,
            "preparation": None,
            "source": None,
            "reason": "policy_disabled",
        },
        "nutrients": nutrients,
    }


def summary(entries: list[dict[str, Any]], *, energy_unit: str = "kcal") -> dict[str, Any]:
    components = {
        row["component"]["code"]: row["component"] for e in entries for row in e["nutrients"]
    }
    totals = []
    for code, component in sorted(components.items()):
        rows = [
            (
                e["entry_id"],
                next((r for r in e["nutrients"] if r["component"]["code"] == code), None),
            )
            for e in entries
        ]
        known = [(entry_id, r) for entry_id, r in rows if r and r["value"] is not None]
        missing = [entry_id for entry_id, r in rows if r is None or r["value"] is None]
        with localcontext() as ctx:
            ctx.prec = 50
            subtotal = quantize(sum((Decimal(r["value"]) for _, r in known), Decimal(0)))
        totals.append(
            {
                "component": component,
                "value": None if missing else number(subtotal),
                "known_subtotal": number(subtotal),
                "known_entries": len(known),
                "total_entries": len(entries),
                "completeness": "partial"
                if known and missing
                else "unavailable"
                if not known
                else "complete",
                "estimated": any(r["status"] == "estimated" for _, r in known),
                "missing_entry_ids": missing,
                "calculation_version": VERSION,
            }
        )
    by_code = {r["component"]["code"]: r for r in totals}
    macro_rows = [by_code.get(code) for code in ("CHOAVL", "PROT", "FAT")]
    denominator = None
    reason = None
    if any(r is None or r["value"] is None for r in macro_rows):
        reason = "missing_macro_values"
    else:
        denominator = quantize(
            sum((Decimal(r["value"]) for r in macro_rows if r is not None), Decimal(0))
        )
        if not denominator:
            denominator = None
            reason = "zero_macro_weight"
    macros = []
    for code, row in zip(("CHOAVL", "PROT", "FAT"), macro_rows, strict=True):
        with localcontext() as ctx:
            ctx.prec = 50
            pct = (
                quantize(Decimal(row["value"]) / denominator * 100)
                if denominator and row is not None
                else None
            )
        macros.append(
            {
                "component_code": code,
                "grams": row["value"] if row else None,
                "known_subtotal_grams": row["known_subtotal"] if row else "0",
                "percent": number(pct),
            }
        )
    energy = by_code.get("ENERC")

    def display(value: str | None) -> str | None:
        if value is None:
            return None
        return number(quantize(Decimal(value) / (Decimal("4.184") if energy_unit == "kcal" else 1)))

    return {
        "nutrients": totals,
        "energy_display": {
            "value": display(energy["value"]) if energy else None,
            "known_subtotal": display(energy["known_subtotal"]) if energy else "0",
            "unit": energy_unit,
            "completeness": energy["completeness"] if energy else "unavailable",
            "estimated": energy["estimated"] if energy else False,
            "derived_from_component": "ENERC",
            "conversion_version": "kj-kcal-4.184-v1",
        },
        "macro_split": {
            "items": macros,
            "denominator_grams": number(denominator),
            "percentage_basis": "weight",
            "denominator_definition": "CHOAVL_g + PROT_g + FAT_g",
            "reason": reason,
            "algorithm_version": MACRO_VERSION,
        },
        "gi": {
            "status": "unavailable",
            "value": None,
            "category": None,
            "reason": "policy_disabled",
            "algorithm_version": "gi-disabled-v1",
            "missing_entry_ids": [],
        },
        "derivation": {
            "algorithm_version": VERSION,
            "algorithm_sha256": fingerprint(ALGORITHM),
            "decimal_policy": "ROUND_HALF_UP_8",
            "input_snapshot_ids": [r["id"] for e in entries for r in e["nutrients"]],
        },
        "warnings": ["nutrition_incomplete"]
        if not totals or any(r["completeness"] != "complete" for r in totals)
        else [],
    }
