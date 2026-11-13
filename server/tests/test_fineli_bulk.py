import csv
import importlib
import io
from datetime import UTC, datetime
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

import pytest
from django.apps import apps
from django.core.cache import cache
from django.core.management import CommandError, call_command
from django.db import connection

from meals.contract import schema
from meals.errors import MealError
from meals.models import Food, FoodDataset, FoodProvider, FoodSourceRecord
from meals.providers.fineli import FineliProvider
from meals.providers.fineli_bulk import FineliArchive
from tests.test_meals import account, meal_request, save

pytestmark = pytest.mark.django_db(transaction=True)


@pytest.fixture(autouse=True)
def reference_data():
    class Editor:
        connection = connection

    importlib.import_module("meals.migrations.0002_reference_data").seed(apps, Editor())
    cache.clear()


def fixture_files():
    # Deliberately separate available/by-difference carbs and three fibre values.
    components = {
        "ENERC": ("KJ", "1000,50"),
        "PROT": ("G", "20,00"),
        "FAT": ("G", "10,00"),
        "CHOAVL": ("G", "30,00"),
        "CHOCDF": ("G", "35,00"),
        "FIBT": ("G", "4,50"),
        "FIBC": ("G", "5,50"),
        "FIBINS": ("G", "2,00"),
        "SUGAR": ("G", ""),
        "NA": ("MG", "0"),
        "NACL": ("MG", "900,00"),
    }
    files = {
        "descript.txt": "Versio. Version. Release. 20.0\r\nLicence: CC-BY 4.0.",
        "food.csv": "FOODID;FOODNAME;PROCESS;EDPORT\n1;Testiruoka ä;BOIL;100\n"
        "2;Toinen ruoka;RAW;87\n3;Nimi ilman arvoja;RAW;100\n",
        "component.csv": "EUFDNAME;COMPUNIT\n"
        + "".join(f"{code};{unit}\n" for code, (unit, _) in components.items()),
        "component_value.csv": "FOODID;EUFDNAME;BESTLOC;ACQTYPE;METHTYPE;METHIND\n"
        + "".join(
            f"{food_id};{code};{value};S;I;MI001\n"
            for food_id in (1, 2)
            for code, (_, value) in components.items()
        ),
        "foodaddunit.csv": "FOODID;FOODUNIT;MASS\n1;PORTM;180,00\n1;DL;85,00\n2;PORTM;200,00\n",
    }
    for locale, name, portion in (
        ("FI", "Testiruoka ä", "keskikokoinen annos"),
        ("SV", "Svensk mat ö", "medelstor portion"),
        ("EN", "Test food", "medium portion"),
    ):
        files[f"foodname_{locale}.csv"] = (
            f"FOODID;FOODNAME;LANG\n1;{name};{locale}\n2;Other {name};{locale}\n"
        )
        files[f"foodunit_{locale}.csv"] = (
            f"THSCODE;DESCRIPT;LANG\nPORTM;{portion};{locale}\nDL;dl;{locale}\n"
        )
    return files


def archive_at(path: Path, files=None):
    with ZipFile(path, "w", compression=ZIP_DEFLATED) as archive:
        for name, content in (files or fixture_files()).items():
            archive.writestr(name, content.encode("cp1252"))
    return path


def run_import(path, **kwargs):
    output = io.StringIO()
    call_command(
        "import_fineli", path, retrieved_at="2026-11-09T12:00:00+02:00", stdout=output, **kwargs
    )
    return output.getvalue()


@pytest.mark.parametrize(
    "source_code,method",
    [("BOIL", "boiled"), ("BOILDR", "boiled"), ("FRIE", "fried"), ("BAK", "baked")],
)
def test_preparation_search_selects_real_source_values_and_localized_names(
    tmp_path, source_code, method
):
    files = fixture_files()
    files["food.csv"] = files["food.csv"].replace(";BOIL;", f";{source_code};")
    files["component_value.csv"] = files["component_value.csv"].replace(
        "2;CHOAVL;30,00;", "2;CHOAVL;71,35;"
    )
    run_import(archive_at(tmp_path / "fineli.zip", files))
    client, _ = account()
    filters = {"q": "food", "sources": "fineli", "locale": "en", "preparation": method}
    page = client.get("/api/v1/foods", filters)
    assert page.status_code == 200
    assert len(page.data["items"]) == 1
    cooked = page.data["items"][0]
    assert cooked["source"]["provider_food_id"] == "1"
    assert cooked["localized_names"]["en"] == "Test food"
    raw = client.get("/api/v1/foods", {**filters, "preparation": "raw"}).data["items"][0]
    assert raw["source_record_id"] != cooked["source_record_id"]
    values = {row["component"]["code"]: row["value_per_100"] for row in cooked["nutrients"]}
    raw_values = {row["component"]["code"]: row["value_per_100"] for row in raw["nutrients"]}
    assert values["CHOAVL"] == "30"
    assert raw_values["CHOAVL"] == "71.35"
    assert client.get("/api/v1/foods", {**filters, "preparation": "magic"}).status_code == 422


def test_preparation_is_part_of_search_cursor_scope(tmp_path):
    files = fixture_files()
    files["food.csv"] = files["food.csv"].replace(";RAW;", ";BOIL;")
    run_import(archive_at(tmp_path / "fineli.zip", files))
    client, _ = account()
    filters = {
        "q": "food",
        "sources": "fineli",
        "locale": "en",
        "preparation": "boiled",
        "limit": 1,
    }
    first = client.get("/api/v1/foods", filters)
    cursor = first.data["next_cursor"]
    assert cursor
    assert client.get("/api/v1/foods", {**filters, "cursor": cursor}).status_code == 200
    assert (
        client.get("/api/v1/foods", {**filters, "cursor": cursor, "preparation": "raw"}).status_code
        == 422
    )


def test_zip_import_search_portion_override_and_source_refresh_preserve_saved_meal(
    tmp_path, monkeypatch
):
    path = archive_at(tmp_path / "fineli.zip")
    output = run_import(path)
    assert "2 revisions created, 0 unchanged" in output
    assert "1 foods without nutrient rows skipped" in output
    assert Food.objects.count() == 2
    record = FoodSourceRecord.objects.get(provider_food_id="1")
    assert record.dataset.version == "20.0"
    assert record.dataset.dataset_key == "fineli-bulk"
    assert record.retrieved_at == datetime(2026, 11, 9, 10, tzinfo=UTC)
    assert record.component_catalogue_sha256 == FineliArchive(path).component_catalogue_sha256
    assert record.raw_payload["component_value"]["FIBC"]["BESTLOC"] == "5,50"
    assert record.raw_payload["archive_sha256"] == FineliArchive(path).archive_sha256

    def unexpected_network(*args, **kwargs):
        pytest.fail("Local Fineli search must never request the upstream API.")

    monkeypatch.setattr(FineliProvider, "search", unexpected_network)
    client, _ = account()
    page = client.get("/api/v1/foods", {"q": "Svensk", "sources": "fineli", "locale": "sv"})
    assert page.status_code == 200, page.data
    assert schema("FoodPage").is_valid(page.data)
    food = next(item for item in page.data["items"] if item["source"]["provider_food_id"] == "1")
    assert food["localized_names"]["sv"] == "Svensk mat ö"
    nutrients = {value["component"]["code"]: value for value in food["nutrients"]}
    assert nutrients["CHOAVL"]["value_per_100"] == "30"
    assert nutrients["CHOCDF"]["value_per_100"] == "35"
    assert nutrients["FIBTG"]["value_per_100"] == "4.5"
    assert nutrients["NA"]["value_per_100"] == "0"
    assert nutrients["SUGAR"]["value_per_100"] is None
    assert nutrients["SUGAR"]["status"] == "missing"
    assert nutrients["FIBTG"]["source_metadata"]["original_value"] == "4,50"
    assert nutrients["FIBTG"]["source_metadata"]["derivation"]["source_component_code"] == "FIBT"
    portion = next(portion for portion in food["portions"] if portion["code"] == "PORTM")
    request = meal_request(
        {"food": food},
        portion={
            "kind": "defined",
            "definition_id": portion["id"],
            "quantity": "2",
            "measured_override": {"kind": "measured", "quantity": "200", "unit": "g"},
        },
    )
    request["ingredients"][0]["origin"] = "manual_search"
    saved = save(client, request).data
    ingredient = saved["ingredients"][0]
    assert ingredient["portion"]["definition_snapshot"]["grams"] == "180"
    assert ingredient["portion"]["grams"] == "200"
    assert ingredient["source"]["dataset_version"] == "20.0"
    assert ingredient["source"]["component_catalogue_sha256"] == record.component_catalogue_sha256
    empty = client.get("/api/v1/foods", {"q": "unmatched food", "sources": "fineli"})
    assert empty.status_code == 200 and empty.data["items"] == []
    assert empty.data["partial"] is False and empty.data["provider_failures"] == []

    assert "0 revisions created, 2 unchanged" in run_import(path)
    assert FoodSourceRecord.objects.count() == 2
    files = fixture_files()
    files["component_value.csv"] = files["component_value.csv"].replace("20,00", "99,00")
    archive_at(path, files)
    run_import(path)
    assert Food.objects.count() == 2 and FoodSourceRecord.objects.count() == 4
    assert (
        str(Food.objects.get(provider_food_id="1").current_source_record_id)
        != food["source_record_id"]
    )
    assert client.get(f"/api/v1/meals/{saved['id']}").data["nutrition"] == saved["nutrition"]
    old = client.get(f"/api/v1/foods/{food['id']}", {"source_record_id": food["source_record_id"]})
    assert old.status_code == 200 and old.data == food


def test_dry_run_and_failed_import_do_not_write_foods_or_select_local_mode(tmp_path, monkeypatch):
    path = archive_at(tmp_path / "fineli.zip")
    assert "Validation only" in run_import(path, dry_run=True)
    assert Food.objects.count() == 0
    provider = FoodProvider.objects.get(slug="fineli")
    assert provider.cache_policy.get("lookup_mode") is None
    original = importlib.import_module("meals.management.commands.import_fineli").persist_food

    def fail_second(provider, item, **kwargs):
        if item["provider_food_id"] == "2":
            raise MealError("INVALID_PROVIDER_PAYLOAD", "Synthetic import failure.")
        return original(provider, item, **kwargs)

    monkeypatch.setattr("meals.management.commands.import_fineli.persist_food", fail_second)
    with pytest.raises(CommandError, match="no partial import retained"):
        run_import(path)
    assert (
        Food.objects.count() == FoodSourceRecord.objects.count() == FoodDataset.objects.count() == 0
    )
    provider.refresh_from_db()
    assert provider.cache_policy.get("lookup_mode") is None


@pytest.mark.parametrize(
    ("filename", "old", "new"),
    [
        ("component.csv", "ENERC;KJ", "ENERC;KCAL"),
        ("component_value.csv", "1000,50", "NaN"),
        (
            "component_value.csv",
            "1;ENERC;1000,50;S;I;MI001",
            "1;ENERC;1000,50;S;I;MI001\n1;ENERC;1;S;I;MI001",
        ),
        ("component_value.csv", "1;ENERC", "999;ENERC"),
        ("foodaddunit.csv", "180,00", "0"),
        ("food.csv", "1;Testiruoka ä;BOIL;100", "1;Testiruoka ä;BOIL;101"),
        ("food.csv", "FOODID;FOODNAME", "WRONGID;FOODNAME"),
        ("descript.txt", "Release. 20.0", "Unknown version"),
    ],
)
def test_rejects_ambiguous_or_invalid_sources_before_writes(tmp_path, filename, old, new):
    files = fixture_files()
    files[filename] = files[filename].replace(old, new)
    path = archive_at(tmp_path / "fineli.zip", files)
    with pytest.raises(CommandError):
        run_import(path)
    assert not Food.objects.exists()


def test_csv_quoted_names_and_encoding(tmp_path):
    files = fixture_files()
    stream = io.StringIO()
    writer = csv.writer(stream, delimiter=";")
    writer.writerow(["FOODID", "FOODNAME", "LANG"])
    writer.writerow(["1", 'Äiti; "test"', "FI"])
    files["foodname_FI.csv"] = stream.getvalue()
    item = next(FineliArchive(archive_at(tmp_path / "fineli.zip", files)).items(locale="fi"))
    assert item["name"] == 'Äiti; "test"'
