"""Read official Fineli CSV archives without extracting files or making HTTP requests."""

import csv
import hashlib
import io
import re
from collections.abc import Iterator
from decimal import Decimal
from pathlib import Path
from typing import Any
from zipfile import BadZipFile, ZipFile

from meals.providers.base import fingerprint
from meals.providers.fineli import FineliProvider
from meals.validation import source_decimal

# Explicit source codes/units, independent of CSV row order. FIBC and FIBINS
# remain distinct: only total dietary fibre FIBT maps to the core FIBTG definition.
COMPONENTS = {
    "ENERC": ("ENERC", "KJ"),
    "PROT": ("PROT", "G"),
    "FAT": ("FAT", "G"),
    "CHOAVL": ("CHOAVL", "G"),
    "CHOCDF": ("CHOCDF", "G"),
    "FIBTG": ("FIBT", "G"),
    "SUGAR": ("SUGAR", "G"),
    "NA": ("NA", "MG"),
}
LOCALES = ("fi", "sv", "en")
MAPPING_VERSION = "fineli-csv-v1"


class FineliArchive:
    def __init__(self, path: Path):
        if path.stat().st_size > 10_000_000:
            raise ValueError("Fineli ZIP exceeds 10 MB.")
        content = path.read_bytes()
        self.archive_sha256 = hashlib.sha256(content).hexdigest()
        try:
            with ZipFile(io.BytesIO(content)) as archive:
                entries = archive.infolist()
                if (
                    len(entries) > 100
                    or len({entry.filename for entry in entries}) != len(entries)
                    or sum(entry.file_size for entry in entries) > 64_000_000
                    or any(entry.file_size > 20_000_000 or entry.flag_bits & 1 for entry in entries)
                ):
                    raise ValueError("Unsupported or oversized Fineli ZIP.")
                # Keep the original source bytes in memory; never extract paths.
                self.files = {entry.filename: archive.read(entry) for entry in entries}
        except (BadZipFile, RuntimeError) as error:
            raise ValueError("Invalid Fineli ZIP.") from error
        description = self.text("descript.txt")
        release = re.search(r"Versio\. Version\. Release\. ([0-9]+(?:\.[0-9]+)*)", description)
        if not release or "CC-BY 4.0" not in description:
            raise ValueError("Unrecognized Fineli release or licence declaration.")
        self.release = release[1]
        self.components = self.keyed("component.csv", "EUFDNAME", {"COMPUNIT"})
        for source_code, unit in COMPONENTS.values():
            if (
                source_code not in self.components
                or self.components[source_code]["COMPUNIT"] != unit
            ):
                raise ValueError(f"Missing or changed component definition: {source_code}.")
        self.component_catalogue_sha256 = fingerprint(self.components)
        self.foods = self.keyed("food.csv", "FOODID", {"FOODNAME", "PROCESS", "EDPORT"})
        if not self.foods or len(self.foods) > 20_000:
            raise ValueError("Expected 1–20000 Fineli foods.")
        self.names = {
            locale: self.keyed(f"foodname_{locale.upper()}.csv", "FOODID", {"FOODNAME", "LANG"})
            for locale in LOCALES
        }
        self.unit_labels = {
            locale: self.keyed(f"foodunit_{locale.upper()}.csv", "THSCODE", {"DESCRIPT", "LANG"})
            for locale in LOCALES
        }
        for locale, names in self.names.items():
            for food_id, row in names.items():
                if food_id not in self.foods or row["LANG"].lower() != locale:
                    raise ValueError("Invalid localized food reference.")
        self.values: dict[str, dict[str, dict[str, str]]] = {}
        for row in self.rows(
            "component_value.csv",
            {"FOODID", "EUFDNAME", "BESTLOC", "ACQTYPE", "METHTYPE", "METHIND"},
        ):
            food_id, code = row["FOODID"], row["EUFDNAME"]
            if food_id not in self.foods or code not in self.components:
                raise ValueError("Unknown nutrient food or component reference.")
            nutrients = self.values.setdefault(food_id, {})
            if code in nutrients:
                raise ValueError("Duplicate food/component value.")
            if row["BESTLOC"]:
                csv_decimal(row["BESTLOC"])
            nutrients[code] = row
        self.portions: dict[str, dict[str, dict[str, str]]] = {}
        for row in self.rows("foodaddunit.csv", {"FOODID", "FOODUNIT", "MASS"}):
            food_id, code = row["FOODID"], row["FOODUNIT"]
            if food_id not in self.foods or any(
                code not in labels for labels in self.unit_labels.values()
            ):
                raise ValueError("Unknown portion food or unit reference.")
            portions = self.portions.setdefault(food_id, {})
            if code in portions or csv_decimal(row["MASS"]) <= 0:
                raise ValueError("Duplicate or nonpositive portion weight.")
            portions[code] = row
        for food_id, row in self.foods.items():
            if not food_id.isdigit() or not row["FOODNAME"] or len(row["FOODNAME"]) > 240:
                raise ValueError("Invalid Fineli food identity or name.")
            if not 0 < csv_decimal(row["EDPORT"]) <= 100:
                raise ValueError("Invalid edible portion percentage.")

    def text(self, name: str) -> str:
        try:
            return self.files[name].decode("cp1252")
        except (KeyError, UnicodeError) as error:
            raise ValueError(f"Missing or invalid Fineli file: {name}.") from error

    def rows(self, name: str, required: set[str]) -> Iterator[dict[str, str]]:
        reader = csv.DictReader(
            io.StringIO(self.text(name), newline=""), delimiter=";", strict=True
        )
        if (
            not reader.fieldnames
            or not required.issubset(reader.fieldnames)
            or len(set(reader.fieldnames)) != len(reader.fieldnames)
        ):
            raise ValueError(f"Unrecognized columns in {name}.")
        for row in reader:
            if None in row or any(value is None for value in row.values()):
                raise ValueError(f"Malformed row in {name}.")
            yield row

    def keyed(self, name: str, key: str, required: set[str]) -> dict[str, dict[str, str]]:
        result = {}
        for row in self.rows(name, required | {key}):
            if not row[key] or row[key] in result:
                raise ValueError(f"Empty or duplicate key in {name}.")
            result[row[key]] = row
        return result

    def items(self, *, locale: str) -> Iterator[dict[str, Any]]:
        if locale not in LOCALES:
            raise ValueError("Unsupported Fineli locale.")
        for food_id in sorted(self.values, key=int):
            food = self.foods[food_id]
            names = {
                language: rows[food_id]["FOODNAME"]
                for language, rows in self.names.items()
                if food_id in rows and rows[food_id]["FOODNAME"]
            }
            names.setdefault("fi", food["FOODNAME"])
            if any(len(name) > 240 for name in names.values()):
                raise ValueError("Fineli localized name exceeds 240 characters.")
            nutrients = {}
            for code, (source_code, _) in COMPONENTS.items():
                source = self.values[food_id].get(source_code)
                if source is None:
                    continue
                value = csv_decimal(source["BESTLOC"]) if source["BESTLOC"] else None
                nutrients[code] = {
                    "value": str(value) if value is not None else None,
                    "original_value": source["BESTLOC"],
                    "original_unit": self.components[source_code]["COMPUNIT"],
                    "path": f"/component_value/{source_code}/BESTLOC",
                    "derivation": {
                        "source_component_code": source_code,
                        "acquisition_type": source["ACQTYPE"],
                        "method_type": source["METHTYPE"],
                        "method_indicator": source["METHIND"],
                    },
                }
            portions: list[dict[str, Any]] = []
            for code, source in sorted(self.portions.get(food_id, {}).items()):
                portions.append(
                    {
                        "code": code,
                        "kind": "size" if code in {"PORTS", "PORTM", "PORTL"} else "household",
                        "label": self.unit_labels[locale][code]["DESCRIPT"],
                        "quantity": "1",
                        "unit": code,
                        "grams": str(csv_decimal(source["MASS"])),
                        "millilitres": None,
                        "estimated": True,
                    }
                )
            yield {
                **FineliProvider().version_info(),
                "dataset_key": "fineli-bulk",
                "dataset_version": self.release,
                "mapping_version": MAPPING_VERSION,
                "component_catalogue_sha256": self.component_catalogue_sha256,
                "provider_food_id": food_id,
                "name": names.get(locale, names["fi"]),
                "localized_names": names,
                "basis_unit": "g",
                "nutrients": nutrients,
                "portions": portions,
                "barcodes": [],
                "package_size": None,
                "density_g_per_ml": None,
                "preparation": food["PROCESS"],
                "quality_flags": ["legacy_zero_values_may_include_missing"]
                + (["edible_portion_below_100"] if csv_decimal(food["EDPORT"]) != 100 else []),
                "raw_payload": {
                    "archive_sha256": self.archive_sha256,
                    "release": self.release,
                    "import_locale": locale,
                    "component_catalogue_sha256": self.component_catalogue_sha256,
                    "food": food,
                    "localized_names": names,
                    "component_value": self.values[food_id],
                    "foodaddunit": self.portions.get(food_id, {}),
                    "portion_labels": {
                        language: {
                            p["code"]: self.unit_labels[language][p["code"]]["DESCRIPT"]
                            for p in portions
                        }
                        for language in LOCALES
                    },
                },
            }


def csv_decimal(value: str) -> Decimal:
    if not re.fullmatch(r"[0-9]+(?:[,.][0-9]+)?", value):
        raise ValueError("Invalid Fineli decimal token.")
    return source_decimal(value.replace(",", "."))
