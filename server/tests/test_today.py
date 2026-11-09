from datetime import UTC, datetime, timedelta
from decimal import Decimal
from importlib import import_module

import pytest
from django.apps import apps
from django.core.cache import cache
from django.db import connection, transaction
from rest_framework.test import APIClient

from glucose.models import GlucoseEntry
from tests.test_meals import account, custom, custom_request, meal_request, save
from today.services import overview

pytestmark = pytest.mark.django_db(transaction=True)
NOW = datetime(2026, 11, 9, 12, tzinfo=UTC)


@pytest.fixture(autouse=True)
def references(monkeypatch):
    class Editor:
        connection = connection

    import_module("meals.migrations.0002_reference_data").seed(apps, Editor())
    cache.clear()
    monkeypatch.setattr("today.views.timezone.now", lambda: NOW)


def reading(profile, at=NOW, value="108"):
    with transaction.atomic():
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT set_config('veriwell.user_id', %s, true)", [str(profile.public_id)]
            )
        return GlucoseEntry.objects.create(
            user=profile,
            glucose_mg_dl=Decimal(value),
            original_value=Decimal(value),
            original_unit="mg/dL",
            measured_at=at,
            context="fasting",
            source="manual",
        )


def summary(client, **params):
    result = client.get(
        "/api/v1/today",
        {
            "timezone": "Europe/Helsinki",
            "glucose_low_mg_dl": "90",
            "glucose_high_mg_dl": "126",
            **params,
        },
    )
    assert result.status_code == 200, result.data
    assert result["Cache-Control"] == "private, no-store"
    return result.data


def logged_meal(client, food, at=NOW, **changes):
    request = meal_request(food)
    request["logged_at"] = at.isoformat()
    request.update(changes)
    return save(client, request).data


def test_today_is_empty_without_falling_back_to_previous_day():
    client, profile = account()
    reading(profile, NOW - timedelta(days=1))
    data = summary(client)
    assert data["recent_logs"] == []
    assert data["widgets"]["readings_in_range"]["reading_count"] == 0
    assert data["widgets"]["readings_in_range"]["percent"] is None
    carbs = data["widgets"]["carbohydrate_intake"]
    assert carbs["total_grams"] == "0" and carbs["meal_count"] == 0
    assert carbs["daily_upper_limit_grams"] is None and carbs["percent"] is None
    assert data["widgets"]["activity"]["status"] == "not_connected"
    assert data["widgets"]["insulin_intake"]["status"] == "not_connected"


def test_full_day_glucose_counts_are_independent_of_feed_limit():
    client, profile = account()
    for index in range(65):
        reading(profile, NOW - timedelta(minutes=index), "108" if index < 39 else "180")
    data = summary(client, limit=2)
    widget = data["widgets"]["readings_in_range"]
    assert widget["reading_count"] == 65 and widget["in_range_count"] == 39
    assert widget["percent"] == "60"
    assert len(data["recent_logs"]) == 2


def test_carbs_use_current_frozen_meal_revisions_and_not_current_food():
    client, _ = account()
    food = custom(client)
    meal = logged_meal(client, food)
    result = client.patch(
        "/api/v1/me/today-preferences", {"daily_carbohydrate_limit_g": "120"}, format="json"
    )
    assert result.status_code == 200
    widget = summary(client)["widgets"]["carbohydrate_intake"]
    assert widget["total_grams"] == "30" and widget["percent"] == "25"
    updated = client.patch(
        f"/api/v1/meals/{meal['id']}", {"notes": "New revision"}, format="json", HTTP_IF_MATCH='"1"'
    )
    assert updated.status_code == 200
    client.patch(
        f"/api/v1/custom-foods/{food['id']}",
        {"nutrients": custom_request(carbs="99")["nutrients"]},
        format="json",
        HTTP_IF_MATCH='"1"',
    )
    assert summary(client)["widgets"]["carbohydrate_intake"]["total_grams"] == "30"
    assert summary(client)["widgets"]["carbohydrate_intake"]["meal_count"] == 1
    client.delete(f"/api/v1/meals/{meal['id']}", HTTP_IF_MATCH='"2"')
    assert summary(client)["widgets"]["carbohydrate_intake"]["total_grams"] == "0"


def test_missing_carbohydrate_is_unknown_with_known_subtotal():
    client, _ = account()
    complete = custom(client)
    logged_meal(client, complete)
    missing = custom(client, name="Unknown carbs", carbs=None)
    logged_meal(client, missing, NOW - timedelta(minutes=1))
    widget = summary(client)["widgets"]["carbohydrate_intake"]
    assert widget["total_grams"] is None and widget["known_grams"] == "30"
    assert widget["completeness"] == "partial" and widget["missing_meal_count"] == 1
    assert widget["percent"] is None


def test_future_and_previous_day_logs_are_not_consumed_today():
    client, profile = account()
    food = custom(client)
    logged_meal(client, food, NOW + timedelta(minutes=1))
    logged_meal(client, food, NOW - timedelta(days=1))
    reading(profile, NOW + timedelta(seconds=1))
    reading(profile, datetime(2026, 11, 8, 21, 59, 59, tzinfo=UTC))
    included = reading(profile, datetime(2026, 11, 8, 22, tzinfo=UTC))
    data = summary(client)
    assert [row["id"] for row in data["recent_logs"]] == [str(included.id)]
    assert data["widgets"]["carbohydrate_intake"]["total_grams"] == "0"


@pytest.mark.parametrize(("date", "hours"), [("2026-03-29", 23), ("2026-10-25", 25)])
def test_local_day_bounds_follow_dst(date, hours):
    _, profile = account()
    now = datetime.fromisoformat(date + "T12:00:00+00:00")
    data = overview(profile, now=now, zone="Europe/Helsinki", low=None, high=None, limit=10)
    start = datetime.fromisoformat(data["day_start"].replace("Z", "+00:00"))
    end = datetime.fromisoformat(data["day_end"].replace("Z", "+00:00"))
    assert (end - start).total_seconds() == hours * 3600
    assert data["date"] == date


def test_mixed_log_order_preserves_subsecond_precision():
    client, profile = account()
    food = custom(client)
    older = logged_meal(client, food, NOW - timedelta(seconds=1))
    newer = reading(profile, NOW - timedelta(seconds=1) + timedelta(microseconds=1))
    data = summary(client)
    assert [(row["kind"], row["id"]) for row in data["recent_logs"]] == [
        ("glucose", str(newer.id)),
        ("meal", older["id"]),
    ]


def test_preferences_and_data_are_scoped_to_account():
    owner, profile = account()
    reading(profile)
    logged_meal(owner, custom(owner))
    owner.patch(
        "/api/v1/me/today-preferences", {"daily_carbohydrate_limit_g": "150"}, format="json"
    )
    other, _ = account("other")
    assert summary(other)["recent_logs"] == []
    assert summary(other)["widgets"]["carbohydrate_intake"]["total_grams"] == "0"
    assert other.get("/api/v1/me/today-preferences").data == {"daily_carbohydrate_limit_g": None}
    assert APIClient().get("/api/v1/today").status_code == 401
    assert APIClient().patch("/api/v1/me/today-preferences", {}).status_code == 401


@pytest.mark.parametrize("value", ["0", "-1", "1.234", True, "NaN", "1000000"])
def test_daily_limit_requires_positive_bounded_decimal(value):
    client, _ = account()
    result = client.patch(
        "/api/v1/me/today-preferences", {"daily_carbohydrate_limit_g": value}, format="json"
    )
    assert result.status_code == 422
    assert client.get("/api/v1/me/today-preferences").data["daily_carbohydrate_limit_g"] is None


def test_daily_limit_can_be_cleared_and_does_not_modify_other_preferences():
    client, profile = account()
    for value in ["175.25", None]:
        result = client.patch(
            "/api/v1/me/today-preferences", {"daily_carbohydrate_limit_g": value}, format="json"
        )
        assert result.status_code == 200 and result.data["daily_carbohydrate_limit_g"] == value
    profile.refresh_from_db()
    assert profile.timezone == "UTC" and profile.preferred_glucose_unit == "mmol/L"
    assert (
        client.patch(
            "/api/v1/me/today-preferences",
            {"daily_carbohydrate_limit_g": "10", "widgets": []},
            format="json",
        ).status_code
        == 422
    )


@pytest.mark.parametrize(
    "params",
    [
        {"timezone": "not/a-zone"},
        {"limit": "0"},
        {"limit": "51"},
        {"glucose_low_mg_dl": "200"},
        {"user_id": "another-user"},
    ],
)
def test_today_rejects_invalid_or_misleading_filters(params):
    client, _ = account()
    data = {"timezone": "UTC", "glucose_low_mg_dl": "90", "glucose_high_mg_dl": "126", **params}
    assert client.get("/api/v1/today", data).status_code == 422


def test_meal_totals_are_not_limited_to_a_history_page():
    client, _ = account()
    food = custom(client)
    for index in range(51):
        logged_meal(client, food, NOW - timedelta(seconds=index))
    widget = summary(client, limit=1)["widgets"]["carbohydrate_intake"]
    assert widget["meal_count"] == 51
    assert widget["total_grams"] == "1530"
    assert widget["completeness"] == "complete"


def test_fully_unknown_carbs_are_unavailable_rather_than_a_zero_total():
    client, _ = account()
    logged_meal(client, custom(client, carbs=None))
    widget = summary(client)["widgets"]["carbohydrate_intake"]
    assert widget["completeness"] == "unavailable"
    assert widget["total_grams"] is None and widget["known_grams"] == "0"
    assert widget["percent"] is None
