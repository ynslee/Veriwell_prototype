"""Fineli v1 keyed fields, checked against official payload 11060 on 2026-11-09.

Do not infer data[] component ordering. Ambiguous convenience fields (notably fibre)
remain missing until a pinned, reviewed positional/bulk mapping is available.
"""

from typing import Any
from urllib.parse import urlencode

from meals.errors import MealError
from meals.providers.base import fetch_json
from meals.validation import source_decimal


class FineliProvider:
    slug = "fineli"
    supports_barcode = False
    base_url = "https://fineli.fi/fineli/api/v1"

    def version_info(self) -> dict[str, Any]:
        return {
            "dataset_key": "fineli-api",
            "data_type": "composition",
            "dataset_version": None,
            "licence_id": "CC-BY-4.0",
            "licence_url": "https://creativecommons.org/licenses/by/4.0/",
            "attribution_text": (
                "Terveyden ja hyvinvoinnin laitos (THL), Fineli. Normalized by VeriWell."
            ),
            "mapping_version": "fineli-keyed-v1",
        }

    def search(self, query: str, *, locale: str, limit: int) -> list[dict[str, Any]]:
        rows = fetch_json(self.base_url + "/foods?" + urlencode({"q": query}))
        if not isinstance(rows, list):
            raise MealError("INVALID_PROVIDER_PAYLOAD", "Unrecognized Fineli search response.")
        return [self.normalize(row, locale=locale) for row in rows[:limit]]

    def get_by_id(self, food_id: str, *, locale: str) -> dict[str, Any]:
        if not food_id.isdigit():
            raise MealError("INVALID_PROVIDER_PAYLOAD", "Invalid Fineli food identifier.")
        return self.normalize(fetch_json(self.base_url + "/foods/" + food_id), locale=locale)

    def get_by_barcode(self, gtin14: str, *, locale: str) -> list[dict[str, Any]]:
        return []

    def normalize(self, raw: dict[str, Any], *, locale: str = "fi") -> dict[str, Any]:
        if (
            not isinstance(raw, dict)
            or raw.get("unit") != "G"
            or source_decimal(raw.get("amount")) != 100
            or not isinstance(raw.get("name"), dict)
            or not isinstance(raw.get("id"), int)
        ):
            raise MealError("INVALID_PROVIDER_PAYLOAD", "Unsupported Fineli food shape or basis.")
        names = {
            k: v for k, v in raw["name"].items() if k in {"fi", "sv", "en"} and isinstance(v, str)
        }
        if not names:
            raise MealError("INVALID_PROVIDER_PAYLOAD", "Fineli food name missing.")
        nutrients = {}
        for code, field in {
            "ENERC": "energy",
            "PROT": "protein",
            "FAT": "fat",
            "CHOAVL": "carbohydrate",
            "SUGAR": "sugar",
        }.items():
            if raw.get(field) is not None:
                nutrients[code] = {"value": str(source_decimal(raw[field])), "path": "/" + field}
        portions = []
        for unit in raw.get("units", []):
            if not isinstance(unit, dict) or not isinstance(unit.get("code"), str):
                raise MealError("INVALID_PROVIDER_PAYLOAD", "Invalid Fineli serving definition.")
            grams = source_decimal(unit.get("mass"))
            if grams <= 0:
                continue
            code = unit["code"]
            labels = unit.get("description", {})
            portions.append(
                {
                    "code": code,
                    "kind": "size" if code in {"PORTS", "PORTM", "PORTL"} else "household",
                    "label": labels.get(locale, labels.get("en", code)),
                    "quantity": "1",
                    "unit": code,
                    "grams": str(grams),
                    "millilitres": None,
                    "estimated": code != "G",
                }
            )
        return {
            "provider_food_id": str(raw["id"]),
            "name": names.get(locale, next(iter(names.values()))),
            "localized_names": names,
            "basis_unit": "g",
            "nutrients": nutrients,
            "portions": portions,
            "barcodes": [],
            "package_size": None,
            "density_g_per_ml": None,
            "preparation": None,
            "quality_flags": ["unverified_positional_components_excluded"],
            "raw_payload": raw,
            **self.version_info(),
        }
