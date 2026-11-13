"""FDC full-detail adapter; search/label values are never mistaken for per-100 values."""

from decimal import Decimal
from typing import Any
from urllib.parse import urlencode

from django.conf import settings

from meals.errors import MealError
from meals.providers.base import fetch_json
from meals.validation import gtin, source_decimal


class FDCProvider:
    slug = "fdc"
    supports_barcode = True
    base_url = "https://api.nal.usda.gov/fdc/v1"

    def version_info(self) -> dict[str, Any]:
        return {
            "dataset_key": "fooddata-central",
            "dataset_version": None,
            "licence_id": "CC0-1.0",
            "licence_url": "https://creativecommons.org/publicdomain/zero/1.0/",
            "attribution_text": (
                "USDA Agricultural Research Service, FoodData Central. Normalized by VeriWell."
            ),
            "mapping_version": "fdc-full-v1",
        }

    def _fetch(self, path: str, **query: Any) -> Any:
        key = settings.FDC_API_KEY
        if not key:
            raise MealError("PROVIDER_UNAVAILABLE", "FDC is not configured.", status=503)
        return fetch_json(self.base_url + path + "?" + urlencode({**query, "api_key": key}))

    def search(self, query: str, *, locale: str, limit: int) -> list[dict[str, Any]]:
        result = self._fetch("/foods/search", query=query, pageSize=min(limit, 10))
        if not isinstance(result, dict) or not isinstance(result.get("foods"), list):
            raise MealError("INVALID_PROVIDER_PAYLOAD", "Invalid FDC search response.")
        return [self.get_by_id(str(row["fdcId"]), locale=locale) for row in result["foods"]]

    def get_by_id(self, food_id: str, *, locale: str) -> dict[str, Any]:
        if not food_id.isdigit():
            raise MealError("INVALID_PROVIDER_PAYLOAD", "Invalid FDC food identifier.")
        return self.normalize(self._fetch("/food/" + food_id, format="full"))

    def get_by_barcode(self, gtin14: str, *, locale: str) -> list[dict[str, Any]]:
        return [
            food
            for food in self.search(retail_code(gtin14), locale=locale, limit=10)
            if gtin14 in food["barcodes"]
        ]

    def normalize(self, raw: dict[str, Any], *, locale: str = "en") -> dict[str, Any]:
        if (
            not isinstance(raw, dict)
            or not isinstance(raw.get("fdcId"), int)
            or not isinstance(raw.get("description"), str)
            or raw.get("dataType") not in {"Foundation", "SR Legacy", "Branded", "Survey (FNDDS)"}
        ):
            raise MealError("INVALID_PROVIDER_PAYLOAD", "Unsupported FDC detail shape.")
        # For Branded liquids basis cannot safely be inferred from the food name.
        # Restrict first implementation to explicitly mass-based branded servings.
        if raw["dataType"] == "Branded" and raw.get("servingSizeUnit", "").lower() != "g":
            raise MealError(
                "INVALID_PROVIDER_PAYLOAD", "FDC liquid basis needs a reviewed mapping."
            )
        mapping = {
            1003: ("PROT", "g"),
            1004: ("FAT", "g"),
            1005: ("CHOCDF", "g"),
            1008: ("ENERC", "kcal"),
            1079: ("FIBTG", "g"),
            1093: ("NA", "mg"),
            2000: ("SUGAR", "g"),
        }
        nutrients = {}
        for index, item in enumerate(raw.get("foodNutrients", [])):
            nutrient = item.get("nutrient", {})
            pair = mapping.get(nutrient.get("id"))
            if pair is None or item.get("amount") is None:
                continue
            code, unit = pair
            if str(nutrient.get("unitName", "")).lower() != unit.lower() or code in nutrients:
                raise MealError(
                    "INVALID_PROVIDER_PAYLOAD", "Conflicting FDC nutrient units/values."
                )
            amount = source_decimal(item["amount"])
            nutrients[code] = {
                "value": str(amount * (Decimal4184 if unit == "kcal" else 1)),
                "original_value": str(amount),
                "original_unit": unit,
                "path": f"/foodNutrients/{index}/amount",
                "derivation": {
                    "provider_derivation": item.get("foodNutrientDerivation", {}),
                    "unit_conversion": {
                        "from": unit,
                        "to": "kJ" if unit == "kcal" else unit,
                        "factor": "4.184" if unit == "kcal" else "1",
                        "version": "canonical-unit-v1",
                    },
                },
            }
        portions = []
        for item in raw.get("foodPortions", []):
            if item.get("gramWeight") is None:
                continue
            portions.append(
                {
                    "code": str(item["id"]),
                    "kind": "household",
                    "label": item.get("portionDescription", "Serving"),
                    "quantity": str(source_decimal(item.get("amount", 1))),
                    "unit": str(item.get("measureUnit", {}).get("name", "serving")),
                    "grams": str(source_decimal(item["gramWeight"])),
                    "millilitres": None,
                    "estimated": True,
                }
            )
        if raw.get("servingSize") is not None and raw.get("servingSizeUnit", "").lower() == "g":
            portions.append(
                {
                    "code": "label-serving",
                    "kind": "serving",
                    "label": raw.get("householdServingFullText", "Label serving"),
                    "quantity": "1",
                    "unit": "serving",
                    "grams": str(source_decimal(raw["servingSize"])),
                    "millilitres": None,
                    "estimated": True,
                }
            )
        return {
            **self.version_info(),
            "provider_food_id": str(raw["fdcId"]),
            "name": raw["description"],
            "localized_names": {"en": raw["description"]},
            "data_type": raw["dataType"],
            "basis_unit": "g",
            "nutrients": nutrients,
            "portions": portions,
            "barcodes": [gtin(raw["gtinUpc"])] if raw.get("gtinUpc") else [],
            "package_size": None,
            "density_g_per_ml": None,
            "preparation": None,
            "quality_flags": ["available_carbohydrate_unavailable"],
            "raw_payload": raw,
        }


Decimal4184 = Decimal("4.184")


def retail_code(gtin14: str) -> str:
    # Remove only representation padding; retain leading zeroes within UPC-A.
    if gtin14.startswith("000000"):
        return gtin14[-8:]
    if gtin14.startswith("00"):
        return gtin14[-12:]
    return gtin14[-13:] if gtin14.startswith("0") else gtin14
