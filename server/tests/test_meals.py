from copy import deepcopy
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from django.db import DatabaseError, connection, transaction
from rest_framework.test import APIClient

from meals.contract import SPEC, schema
from meals.models import FoodProvider, MealIngredient, MealRevision
from meals.providers.fdc import FDCProvider
from meals.providers.fineli import FineliProvider
from meals.validation import gtin
from tests.helpers import account, custom, custom_request, meal_request, save

pytestmark = [
    pytest.mark.django_db(transaction=True),
    pytest.mark.usefixtures("meal_reference_data"),
]


def test_preview_and_save_use_weight_percentages_and_editable_provider_default():
    client, _ = account()
    food = custom(client)
    portion = {
        "kind": "defined",
        "quantity": "2",
        "definition_id": food["food"]["portions"][0]["id"],
        "measured_override": {"kind": "measured", "quantity": "200", "unit": "g"},
    }
    request = meal_request(food, portion=portion)
    preview = client.post("/api/v1/meal-previews", request, format="json")
    assert preview.status_code == 200, preview.data
    assert schema("MealPreview").is_valid(preview.data)
    saved = save(client, request)
    assert saved["ETag"] == '"1"'
    assert saved.data["logged_at"] == "2026-11-09T11:00:00Z"
    entry = saved.data["ingredients"][0]
    assert entry["portion"]["definition_snapshot"]["grams"] == "180"
    assert entry["portion"]["grams"] == "200"  # Override is the total, not 2 * 200.
    assert entry["portion"]["conversion"]["kind"] == "user"
    split = saved.data["nutrition"]["macro_split"]
    assert split["denominator_grams"] == "120"
    assert split["percentage_basis"] == "weight"
    assert [r["percent"] for r in split["items"]] == ["50", "33.33333333", "16.66666667"]
    assert split["algorithm_version"] == "macro-weight-v1"
    for nutrient in entry["nutrients"]:
        trace = nutrient["provenance"]["trace"]
        assert trace["provider_slug"] == "user-entered"
        assert trace["provider_food_id"]
        assert trace["retrieved_at"] and trace["licence_id"]
    assert saved.data["nutrition"]["gi"]["status"] == "unavailable"


def test_meal_log_date_cutoff_applies_to_creates_and_changed_timestamps(monkeypatch):
    client, _ = account()
    food = custom(client)
    now = datetime(2028, 2, 29, 23, 59, tzinfo=UTC)
    monkeypatch.setattr("common.log_dates.timezone.now", lambda: now)
    old = "2023-02-27T23:59:59Z"
    cutoff = "2023-02-28T00:00:00Z"
    request = meal_request(food)
    rejected = client.post(
        "/api/v1/meals",
        {**request, "logged_at": old},
        format="json",
        HTTP_IDEMPOTENCY_KEY=str(uuid4()),
    )
    assert rejected.status_code == 422, rejected.data

    request["logged_at"] = cutoff
    key = str(uuid4())
    saved = save(client, request, key=key)
    url = f"/api/v1/meals/{saved.data['id']}"
    updated = client.patch(url, {"logged_at": old}, format="json", HTTP_IF_MATCH='"1"')
    assert updated.status_code == 422, updated.data

    now += timedelta(minutes=1)
    assert save(client, request, key=key).data["id"] == saved.data["id"]
    edited = client.patch(
        url, {"logged_at": cutoff, "notes": "Updated"}, format="json", HTTP_IF_MATCH='"1"'
    )
    assert edited.status_code == 200, edited.data
    assert edited.data["logged_at"] == cutoff
    assert saved.data["nutrition"]["gi"]["value"] is None


def test_missing_values_are_not_zero_and_incomplete_macros_have_no_percentages():
    client, _ = account()
    food = custom(client, protein=None, fat="0")
    result = save(client, meal_request(food)).data
    totals = {r["component"]["code"]: r for r in result["nutrition"]["nutrients"]}
    assert totals["PROT"]["value"] is None
    assert totals["PROT"]["completeness"] == "unavailable"
    assert totals["FAT"]["value"] == "0"
    assert totals["FAT"]["completeness"] == "complete"
    assert all(r["percent"] is None for r in result["nutrition"]["macro_split"]["items"])
    assert "nutrition_incomplete" in result["nutrition"]["warnings"]


def test_source_updates_and_deletion_cannot_change_saved_or_reused_snapshots():
    client, _ = account()
    food = custom(client)
    saved = save(client, meal_request(food)).data
    changed = client.patch(
        f"/api/v1/custom-foods/{food['id']}",
        {"nutrients": custom_request(protein="99")["nutrients"]},
        format="json",
        HTTP_IF_MATCH='"1"',
    )
    assert changed.status_code == 200, changed.data
    assert changed.data["food"]["source_record_id"] != food["food"]["source_record_id"]
    assert (
        client.delete(f"/api/v1/custom-foods/{food['id']}", HTTP_IF_MATCH='"2"').status_code == 204
    )
    original = client.get(f"/api/v1/meals/{saved['id']}")
    assert original.status_code == 200
    assert original.data["nutrition"] == saved["nutrition"]
    edited = client.patch(
        f"/api/v1/meals/{saved['id']}",
        {"notes": "After source deletion"},
        format="json",
        HTTP_IF_MATCH='"1"',
    )
    assert edited.status_code == 200, edited.data
    assert edited.data["revision"] == 2
    assert (
        edited.data["ingredients"][0]["nutrients"][0]["provenance"]
        == saved["ingredients"][0]["nutrients"][0]["provenance"]
    )
    assert edited.data["nutrition"]["macro_split"] == saved["nutrition"]["macro_split"]
    assert edited.data["ingredients"][0]["source_record_id"] == food["food"]["source_record_id"]
    history = client.get(f"/api/v1/meals/{saved['id']}/revisions/1")
    assert history.status_code == 200
    assert history.data["meal"]["notes"] is None
    assert history.data["meal"]["nutrition"] == saved["nutrition"]
    assert (
        client.patch(
            f"/api/v1/meals/{saved['id']}", {"notes": "stale"}, format="json", HTTP_IF_MATCH='"1"'
        ).status_code
        == 412
    )
    assert (
        client.patch(
            f"/api/v1/meals/{saved['id']}", {"notes": "no precondition"}, format="json"
        ).status_code
        == 428
    )


def test_idempotency_replays_original_response_and_rejects_conflicts_or_deleted_meal():
    client, _ = account()
    request = meal_request(custom(client))
    first = save(client, request, "stable-key")
    assert save(client, request, "stable-key").data == first.data
    changed = deepcopy(request)
    changed["notes"] = "Different"
    conflict = client.post(
        "/api/v1/meals", changed, format="json", HTTP_IDEMPOTENCY_KEY="stable-key"
    )
    assert conflict.status_code == 409
    assert conflict.data["error"]["code"] == "IDEMPOTENCY_MISMATCH"
    path = f"/api/v1/meals/{first.data['id']}"
    assert (
        client.patch(path, {"notes": "edited"}, format="json", HTTP_IF_MATCH='"1"').status_code
        == 200
    )
    replay = save(client, request, "stable-key")
    assert replay.data == first.data and replay["ETag"] == '"1"'
    assert client.delete(path, HTTP_IF_MATCH='"2"').status_code == 204
    assert client.delete(path, HTTP_IF_MATCH='"2"').status_code == 204
    assert client.get(path).status_code == 404
    deleted = client.post(
        "/api/v1/meals", request, format="json", HTTP_IDEMPOTENCY_KEY="stable-key"
    )
    assert deleted.status_code == 409
    assert deleted.data["error"]["code"] == "RESOURCE_DELETED"


def test_ownership_filtering_bound_cursors_and_private_food_selection():
    first, _ = account("first")
    first_food = custom(first)
    old_request = meal_request(first_food)
    old_request["logged_at"] = "2026-11-08T00:00:00Z"
    old = save(first, old_request).data
    new = save(first, meal_request(first_food)).data
    other, _ = account("other")
    other_food = custom(other, name="Private secret")
    other_meal = save(other, meal_request(other_food)).data
    assert first.get(f"/api/v1/custom-foods/{other_food['id']}").status_code == 404
    assert first.get(f"/api/v1/foods/{other_food['food']['id']}").status_code == 404
    assert first.get(f"/api/v1/meals/{other_meal['id']}").status_code == 404
    stolen = first.post("/api/v1/meal-previews", meal_request(other_food), format="json")
    assert stolen.status_code == 404
    result = first.get("/api/v1/meals", {"limit": 1})
    assert result.data["items"][0]["id"] == new["id"]
    assert (
        first.get("/api/v1/meals", {"limit": 1, "cursor": result.data["next_cursor"]}).data[
            "items"
        ][0]["id"]
        == old["id"]
    )
    assert other.get("/api/v1/meals", {"cursor": result.data["next_cursor"]}).status_code == 422
    assert (
        first.get(
            "/api/v1/meals", {"from": "2026-11-09T00:00:00Z", "to": "2026-11-10T00:00:00Z"}
        ).data["items"][0]["id"]
        == new["id"]
    )
    assert (
        first.get(
            "/api/v1/meals", {"from": "2026-11-10T00:00:00Z", "to": "2026-11-09T00:00:00Z"}
        ).status_code
        == 422
    )


def test_custom_symptoms_are_reusable_only_by_the_account_that_created_them():
    client, _ = account()
    other, _ = account("other")
    url = "/api/v1/symptoms"
    assert client.post(url, {"name": "   "}, format="json").status_code == 422
    response = client.post(url, {"name": "  Dry   mouth  "}, format="json")
    assert response.status_code == 201, response.data
    symptom = response.data
    assert schema("Symptom").is_valid(symptom)
    assert symptom["localized_labels"] == {"en": "Dry mouth"}
    code = symptom["code"]
    repeated = client.post(url, {"name": "dry mouth"}, format="json")
    assert repeated.status_code == 200 and repeated.data == symptom
    assert code in {item["code"] for item in client.get(url).data["items"]}
    assert code not in {item["code"] for item in other.get(url).data["items"]}
    other_symptom = other.post(url, {"name": "Dry mouth"}, format="json")
    assert other_symptom.status_code == 201 and other_symptom.data["code"] != code

    for _ in range(2):
        body = meal_request(custom(client))
        body.update(symptoms_answer="reported", symptoms=[{"symptom_code": code}])
        assert save(client, body).data["symptoms"] == [
            {
                "symptom_code": code,
                "label_snapshot": {"en": "Dry mouth"},
                "vocabulary_version": "user-1",
            }
        ]
    body = meal_request(custom(other))
    body.update(symptoms_answer="reported", symptoms=[{"symptom_code": code}])
    assert other.post("/api/v1/meal-previews", body, format="json").status_code == 404


def test_simple_symptoms_preferences_and_invalid_units_or_deferred_images():
    client, _ = account()
    request = meal_request(custom(client))
    request["symptoms_answer"] = "reported"
    request["symptoms"] = [{"symptom_code": "bloating"}]
    result = save(client, request).data
    assert result["symptoms"][0]["symptom_code"] == "bloating"
    assert set(result["symptoms"][0]) == {"symptom_code", "label_snapshot", "vocabulary_version"}
    defaults = client.get("/api/v1/me/nutrition-display-preferences")
    assert defaults.status_code == 200 and defaults["ETag"] == '"1"'
    updated = {k: v for k, v in defaults.data.items() if k not in {"revision", "updated_at"}}
    updated["component_codes"] = ["FAT", "ENERC"]
    updated["energy_unit"] = "kJ"
    changed = client.put(
        "/api/v1/me/nutrition-display-preferences", updated, format="json", HTTP_IF_MATCH='"1"'
    )
    assert changed.status_code == 200 and changed.data["revision"] == 2
    assert (
        client.put(
            "/api/v1/me/nutrition-display-preferences", updated, format="json", HTTP_IF_MATCH='"1"'
        ).status_code
        == 412
    )
    assert client.get(f"/api/v1/meals/{result['id']}").data["nutrition"] == result["nutrition"]
    request["ingredients"][0]["portion"] = {"kind": "measured", "quantity": "100", "unit": "ml"}
    invalid = client.post("/api/v1/meal-previews", request, format="json")
    assert (
        invalid.status_code == 422
        and invalid.data["error"]["code"] == "PORTION_CONVERSION_UNAVAILABLE"
    )
    request["ingredients"][0]["portion"]["unit"] = "g"
    request["symptoms"][0]["severity"] = 3
    assert client.post("/api/v1/meal-previews", request, format="json").status_code == 422
    request["symptoms"] = [{"symptom_code": "bloating"}]
    request["image_ids"] = [str(uuid4())]
    assert client.post("/api/v1/meal-previews", request, format="json").status_code == 404
    assert client.post("/api/v1/meal-analyses", {}, format="json").status_code == 404


def test_database_sealing_tenant_isolation_and_late_child_protection():
    client, profile = account()
    saved = save(client, meal_request(custom(client))).data
    with transaction.atomic():
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT set_config('veriwell.user_id', %s, true)", [str(profile.public_id)]
            )
        with pytest.raises(DatabaseError), transaction.atomic():
            MealRevision.objects.filter(meal_id=saved["id"]).update(name="silently changed")
        entry = MealIngredient.objects.get(revision__meal_id=saved["id"])
        with pytest.raises(DatabaseError), transaction.atomic():
            entry.id = uuid4()
            entry.entry_id = uuid4()
            entry.position = 1
            entry.save(force_insert=True)
    with transaction.atomic():
        with connection.cursor() as cursor:
            cursor.execute("SELECT rolbypassrls, rolsuper FROM pg_roles WHERE rolname=current_user")
            assert cursor.fetchone() == (False, False)
            cursor.execute("SELECT set_config('veriwell.user_id','',true)")
            cursor.execute("SELECT count(*) FROM meals")
            assert cursor.fetchone()[0] == 0
            cursor.execute(
                "SELECT set_config('veriwell.user_id',%s,true)", [str(profile.public_id)]
            )
            cursor.execute("SELECT count(*) FROM meals")
            assert cursor.fetchone()[0] == 1


def test_provider_mapping_is_keyed_and_retains_carb_semantics_and_gtin(monkeypatch):
    payload = {
        "id": 11060,
        "unit": "G",
        "amount": 100,
        "name": {"en": "Synthetic fixture"},
        "energy": "1000",
        "carbohydrate": "30",
        "protein": "20",
        "fat": "10",
        "fiber": "0",
        "data": [999999],
        "units": [{"code": "PORTM", "mass": 180, "description": {"en": "Medium"}}],
    }
    normalized = FineliProvider().normalize(payload, locale="en")
    assert normalized["nutrients"]["CHOAVL"]["value"] == "30"
    assert "FIBTG" not in normalized["nutrients"]  # Ambiguous convenience field is excluded.
    assert normalized["portions"][0]["grams"] == "180"
    fdc = {
        "fdcId": 123,
        "description": "Synthetic branded fixture",
        "dataType": "Branded",
        "servingSize": 25,
        "servingSizeUnit": "g",
        "gtinUpc": "077034085228",
        "foodNutrients": [
            {"nutrient": {"id": 1005, "unitName": "G"}, "amount": "30"},
            {"nutrient": {"id": 1008, "unitName": "KCAL"}, "amount": "100"},
        ],
    }
    normalized = FDCProvider().normalize(fdc)
    assert "CHOCDF" in normalized["nutrients"] and "CHOAVL" not in normalized["nutrients"]
    assert Decimal(normalized["nutrients"]["ENERC"]["value"]) == Decimal("418.4")
    assert normalized["nutrients"]["ENERC"]["derivation"]["unit_conversion"]["factor"] == "4.184"
    assert normalized["barcodes"] == ["00077034085228"]
    assert gtin("077034085228") == "00077034085228"
    provider = FDCProvider()
    queries = []

    def search(query, **kwargs):
        queries.append(query)
        return [normalized]

    monkeypatch.setattr(provider, "search", search)
    assert provider.get_by_barcode("00077034085228", locale="en") == [normalized]
    assert queries == ["077034085228"]
    assert len(SPEC["paths"]) == 15
    assert set(SPEC["paths"]["/meals/{meal_id}/copy"]) == {"parameters", "post"}


def test_volume_basis_uses_explicit_density_and_freezes_conversion_evidence():
    client, _ = account()
    body = custom_request()
    body["basis_unit"] = "ml"
    body["density_g_per_ml"] = "0.8"
    response = client.post("/api/v1/custom-foods", body, format="json")
    assert response.status_code == 201, response.data
    result = save(
        client,
        meal_request(response.data, portion={"kind": "measured", "quantity": "0.2", "unit": "kg"}),
    ).data
    portion = result["ingredients"][0]["portion"]
    assert portion["grams"] == "200"
    assert portion["millilitres"] == "250"
    assert portion["resolved_basis_quantity"] == "250"
    assert portion["conversion"]["density_g_per_ml"] == "0.8"
    carbs = next(r for r in result["nutrition"]["nutrients"] if r["component"]["code"] == "CHOAVL")
    assert carbs["value"] == "75"
    assert carbs["estimated"] is True


def test_partial_totals_expose_subtotal_and_the_missing_entry():
    client, _ = account()
    first = meal_request(custom(client))
    second = meal_request(custom(client, name="Incomplete", protein=None))
    first["ingredients"] += second["ingredients"]
    result = save(client, first).data
    protein = next(r for r in result["nutrition"]["nutrients"] if r["component"]["code"] == "PROT")
    assert protein["value"] is None
    assert protein["known_subtotal"] == "20"
    assert protein["completeness"] == "partial"
    assert protein["known_entries"] == 1 and protein["total_entries"] == 2
    assert protein["missing_entry_ids"] == [second["ingredients"][0]["entry_id"]]


def test_search_sessions_pin_local_source_revisions_and_report_source_outages(monkeypatch):
    from meals.catalogue import persist_food
    from meals.errors import MealError

    client, _ = account()
    provider = FoodProvider.objects.get(slug="fineli")
    for index in range(2):
        raw = {
            "id": 11060 + index,
            "unit": "G",
            "amount": 100,
            "name": {"fi": "Fineli fixture " + str(index)},
            "energy": "1000",
            "carbohydrate": "30",
            "protein": "20",
            "fat": "10",
            "units": [],
        }
        persist_food(provider, FineliProvider().normalize(raw))
    page = client.get("/api/v1/foods", {"q": "Fineli fixture", "limit": 1})
    assert page.status_code == 200, page.data
    assert schema("FoodPage").is_valid(page.data)
    original_id = page.data["items"][0]["source_record_id"]
    second = client.get(
        "/api/v1/foods", {"q": "Fineli fixture", "limit": 1, "cursor": page.data["next_cursor"]}
    )
    assert second.status_code == 200 and len(second.data["items"]) == 1
    raw["protein"] = "99"
    newer = persist_food(provider, FineliProvider().normalize(raw))
    assert newer.id != original_id

    def unavailable(*args, **kwargs):
        raise MealError("PROVIDER_UNAVAILABLE", "Unavailable", status=503)

    monkeypatch.setattr(FineliProvider, "search", unavailable)
    failed = client.get("/api/v1/foods", {"q": "no local match"})
    assert failed.status_code == 503
    assert failed.data["error"]["code"] == "SOURCE_UNAVAILABLE"
    assert (
        client.get("/api/v1/foods", {"q": "Fineli fixture", "sources": "unknown"}).status_code
        == 422
    )


def test_food_search_ranks_exact_prefix_and_word_matches_across_pages():
    client, _ = account()
    names = [
        "Chicken breast",
        "Chicken breast grilled",
        "Breast of chicken",
        "A chicken breastbone",
    ]
    for name in reversed(names):
        custom(client, name=name)
    custom(client, name="Chicken thigh")

    params = {"q": " chicken breast ", "sources": "user-entered", "limit": 1}
    for expected in names:
        page = client.get("/api/v1/foods", params)
        assert page.status_code == 200, page.data
        assert [item["name"] for item in page.data["items"]] == [expected]
        params["cursor"] = page.data["next_cursor"]
    assert params["cursor"] is None


def test_food_search_breaks_relevance_ties_by_the_display_language():
    from meals.catalogue import persist_food

    client, _ = account()
    provider = FoodProvider.objects.get(slug="fineli")
    entries = [
        ("Rice", {"en": "Zed, rice", "fi": "Zed, rice", "sv": "Zed, rice"}),
        ("Rice aardvark", {"en": "Rice zebra", "fi": "Rice Äyrä", "sv": "Rice Ål"}),
        ("Rice mango", {"en": "Rice Äpple", "fi": "Rice Zeta", "sv": "Rice Äpple"}),
        ("Rice zulu", {"en": "   ", "sv": ""}),
        ("Rice zz", {"en": "rice Apricot", "fi": ""}),
    ]
    for food_id, (name, localized_names) in enumerate(entries, start=1):
        raw = {"id": food_id, "unit": "G", "amount": 100, "name": localized_names}
        item = FineliProvider().normalize(raw)
        persist_food(provider, {**item, "name": name})

    for locale, expected in {
        "en": ["Rice", "Rice mango", "Rice zz", "Rice aardvark", "Rice zulu"],
        "fi": ["Rice", "Rice zz", "Rice mango", "Rice zulu", "Rice aardvark"],
        "sv": ["Rice", "Rice zz", "Rice zulu", "Rice aardvark", "Rice mango"],
    }.items():
        params = {"q": "rice", "sources": "fineli", "locale": locale, "limit": 2}
        names = []
        while True:
            page = client.get("/api/v1/foods", params)
            assert page.status_code == 200, page.data
            names.extend(item["name"] for item in page.data["items"])
            if not page.data["next_cursor"]:
                break
            params["cursor"] = page.data["next_cursor"]
        assert names == expected, locale


def test_food_search_orders_comma_separated_name_parts_in_locale_order():
    client, _ = account()
    common = [
        "Rice, brown",
        "Rice, white",
        "Rice, white ,  plain",
        "Rice, white,salted",
        "Rice, Zebra",
    ]
    accented = "Rice, Äpple"
    product = "Rice ice cream"
    for name in [product, *reversed(common), accented, "Rice"]:
        custom(client, name=name)

    for locale, qualified in {
        "en": [accented, *common],
        "fi": [*common, accented],
        "sv": [*common, accented],
    }.items():
        page = client.get(
            "/api/v1/foods", {"q": "rice", "sources": "user-entered", "locale": locale}
        )
        assert page.status_code == 200, page.data
        assert [item["name"] for item in page.data["items"]] == ["Rice", *qualified, product]


def test_food_search_matches_localized_words_and_recovers_typos():
    from meals.catalogue import persist_food

    client, _ = account()
    provider = FoodProvider.objects.get(slug="fineli")
    provider.cache_policy = {**provider.cache_policy, "lookup_mode": "local"}
    provider.save(update_fields=["cache_policy"])
    names = {
        "fi": "BROILERI, RINTAFILEE, PAISTETTU, NAHATON",
        "sv": "KYCKLING, BRÖSTFILÉ UTAN SKINN, STEKT",
        "en": "CHICKEN BREAST WITHOUT SKIN, FRIED",
    }
    item = FineliProvider().normalize({"id": 7530, "unit": "G", "amount": 100, "name": names})
    record = persist_food(provider, {**item, "preparation": "FRIE"})
    custom(client, name=f"A {names['en']}")
    exact = client.get("/api/v1/foods", {"q": names["en"].lower(), "locale": "en", "limit": 1})
    assert exact.status_code == 200, exact.data
    assert [item["id"] for item in exact.data["items"]] == [str(record.food_id)]
    assert exact.data["next_cursor"] is not None

    for locale, query in [
        ("fi", "rintafilee broileri"),
        ("sv", "bröstfilé kyckling"),
        ("en", names["en"].lower()),
        ("fi", "broilerri"),
        ("sv", "kycklign"),
        ("en", "chikcen"),
        ("en", "chikcen breast"),
    ]:
        page = client.get("/api/v1/foods", {"q": query, "sources": "fineli", "locale": locale})
        assert page.status_code == 200, (query, page.data)
        assert [item["id"] for item in page.data["items"]] == [str(record.food_id)], query

    for query in ("xy", "zzzzzz", "unmatched breast", "rintafilee kyckling"):
        page = client.get("/api/v1/foods", {"q": query, "sources": "fineli"})
        assert page.status_code == 200, (query, page.data)
        assert page.data["items"] == [], query

    boiled = client.get(
        "/api/v1/foods", {"q": "chikcen", "sources": "fineli", "preparation": "boiled"}
    )
    assert boiled.status_code == 200, boiled.data
    assert boiled.data["items"] == []


def test_barcode_lookup_exact_match_retains_leading_zeroes():
    from meals.catalogue import persist_food

    client, _ = account()
    provider = FoodProvider.objects.get(slug="fdc")
    provider.enabled = True
    provider.save(update_fields=["enabled"])
    item = FDCProvider().normalize(
        {
            "fdcId": 123,
            "description": "Synthetic packaged product",
            "dataType": "Branded",
            "servingSize": 25,
            "servingSizeUnit": "g",
            "gtinUpc": "077034085228",
            "foodNutrients": [{"nutrient": {"id": 1005, "unitName": "G"}, "amount": "30"}],
        }
    )
    persist_food(provider, item)
    result = client.get("/api/v1/foods/barcode/077034085228", {"sources": "fdc"})
    assert result.status_code == 200, result.data
    assert result.data["gtin14"] == "00077034085228"
    assert len(result.data["candidates"]) == 1
    assert result.data["candidates"][0]["package_size"] is None
    assert result.data["candidates"][0]["portions"][0]["grams"] == "25"
    assert client.get("/api/v1/foods/barcode/077034085229").status_code == 422


def test_offline_import_records_source_retrieval_time_and_rolls_back_invalid_batches(tmp_path):
    import json
    from datetime import UTC, datetime

    from django.core.management import CommandError, call_command

    from meals.models import Food, FoodSourceRecord

    raw = {
        "id": 11060,
        "unit": "G",
        "amount": 100,
        "name": {"en": "Recorded source fixture"},
        "energy": "1000",
        "protein": "20",
        "fat": "10",
        "carbohydrate": "30",
        "units": [],
    }
    path = tmp_path / "foods.json"
    path.write_text(json.dumps(raw))
    call_command("import_foods", "fineli", path, locale="en", retrieved_at="2020-01-01T00:00:00Z")
    record = FoodSourceRecord.objects.get(provider_food_id="11060")
    assert record.retrieved_at == datetime(2020, 1, 1, tzinfo=UTC)
    assert record.created_at > record.retrieved_at
    assert record.sealed_at is not None
    assert record.sealed_at > record.retrieved_at
    path.write_text(json.dumps([{**raw, "id": 11061}, {"bad": "shape"}]))
    with pytest.raises(CommandError):
        call_command(
            "import_foods", "fineli", path, locale="en", retrieved_at="2020-01-01T00:00:00Z"
        )
    assert not Food.objects.filter(provider_food_id="11061").exists()


def test_published_openapi_uses_runtime_contract_and_excludes_deferred_endpoints():
    client = APIClient()
    response = client.get("/api/schema/", HTTP_ACCEPT="application/vnd.oai.openapi+json")
    assert response.status_code == 200
    document = response.data
    assert document["openapi"] == "3.1.0"
    create = document["paths"]["/api/v1/meals"]["post"]
    assert (
        create["requestBody"]["content"]["application/json"]["schema"]["$ref"]
        == "#/components/schemas/MealContractMealCreate"
    )
    assert (
        document["components"]["schemas"]["MealContractMealCreate"]["properties"]["image_ids"][
            "maxItems"
        ]
        == 10
    )
    assert (
        "denominator_grams"
        in document["components"]["schemas"]["MealContractMacroSplit"]["properties"]
    )
    assert "/api/v1/meal-analyses" not in document["paths"]
