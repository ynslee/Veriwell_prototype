from datetime import UTC, datetime

import pytest

from tests.helpers import create_entry, custom, meal_request, save

pytestmark = [
    pytest.mark.django_db(transaction=True),
    pytest.mark.integration,
    pytest.mark.usefixtures("meal_reference_data"),
]


def test_today_reflects_saved_edited_and_deleted_glucose_and_meals(
    profile_factory, login_client, monkeypatch
):
    monkeypatch.setattr("today.views.timezone.now", lambda: datetime(2026, 11, 9, 12, tzinfo=UTC))
    owner, _ = login_client(profile_factory())
    reading = create_entry(owner, value=108, measured_at="2026-11-09T10:00:00Z")
    draft = meal_request(custom(owner))
    meal = save(owner, draft).data
    parameters = {
        "timezone": "Europe/Helsinki",
        "glucose_low_mg_dl": "90",
        "glucose_high_mg_dl": "126",
    }

    initial = owner.get("/api/v1/today", parameters)
    assert initial.status_code == 200, initial.data
    assert initial["Cache-Control"] == "private, no-store"
    assert initial.data["widgets"]["readings_in_range"]["in_range_count"] == 1
    assert initial.data["widgets"]["carbohydrate_intake"]["total_grams"] == "30"
    assert {row["id"] for row in initial.data["recent_logs"]} == {reading["id"], meal["id"]}

    glucose_path = f"/api/v1/glucose-entries/{reading['id']}"
    meal_path = f"/api/v1/meals/{meal['id']}"
    edited_reading = owner.patch(glucose_path, {"value": "180", "unit": "mg/dL"}, format="json")
    assert edited_reading.status_code == 200, edited_reading.data
    draft["ingredients"][0]["portion"]["quantity"] = "200"
    edited_meal = owner.patch(
        meal_path, {"ingredients": draft["ingredients"]}, format="json", HTTP_IF_MATCH='"1"'
    )
    assert edited_meal.status_code == 200, edited_meal.data
    updated = owner.get("/api/v1/today", parameters)
    assert updated.status_code == 200
    assert updated.data["widgets"]["readings_in_range"]["reading_count"] == 1
    assert updated.data["widgets"]["readings_in_range"]["in_range_count"] == 0
    assert updated.data["widgets"]["carbohydrate_intake"]["meal_count"] == 1
    assert updated.data["widgets"]["carbohydrate_intake"]["total_grams"] == "60"

    assert owner.delete(glucose_path).status_code == 204
    assert owner.delete(meal_path, HTTP_IF_MATCH=edited_meal["ETag"]).status_code == 204
    emptied = owner.get("/api/v1/today", parameters)
    assert emptied.status_code == 200
    assert emptied.data["recent_logs"] == []
    assert emptied.data["widgets"]["readings_in_range"]["reading_count"] == 0
    assert emptied.data["widgets"]["carbohydrate_intake"]["meal_count"] == 0
    assert emptied.data["widgets"]["carbohydrate_intake"]["total_grams"] == "0"
