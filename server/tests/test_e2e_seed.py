"""Safety checks for the destructive E2E reset command, on real PostgreSQL."""

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import connection
from rest_framework.exceptions import ValidationError

from accounts.models import AccountProfile
from meals.models import FoodProvider
from tests.factories import TEST_PASSWORD
from tests.helpers import custom, meal_request

pytestmark = [pytest.mark.django_db(transaction=True), pytest.mark.integration]


@pytest.mark.parametrize("missing_gate", ["APP_ENVIRONMENT", "VERIWELL_E2E_ENABLED", "database"])
def test_e2e_reset_refuses_an_unconfirmed_database_without_deleting_accounts(
    monkeypatch, profile_factory, missing_gate
):
    profile = profile_factory()
    monkeypatch.setenv("APP_ENVIRONMENT", "e2e")
    monkeypatch.setenv("VERIWELL_E2E_ENABLED", "1")
    if missing_gate != "database":
        monkeypatch.delenv(missing_gate)
    database = connection.settings_dict["NAME"]
    if missing_gate == "database":
        database = "veriwell_development"

    with pytest.raises(CommandError, match="Reset"):
        call_command("e2e_seed", reset=True, database_name=database)

    assert AccountProfile.objects.filter(pk=profile.pk).exists()


def test_e2e_reset_removes_saved_health_data_and_reseeds_a_usable_account(monkeypatch, api_client):
    monkeypatch.setenv("APP_ENVIRONMENT", "e2e")
    monkeypatch.setenv("VERIWELL_E2E_ENABLED", "1")
    monkeypatch.setenv("E2E_ACCOUNT_PASSWORD", TEST_PASSWORD)
    database = connection.settings_dict["NAME"]

    def reset():
        call_command("e2e_seed", reset=True, database_name=database)

    def login():
        pair = api_client.post(
            "/api/v1/auth/token/",
            {
                "email": "e2e@example.test",
                "password": TEST_PASSWORD,
            },
            format="json",
        )
        assert pair.status_code == 200, pair.data
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {pair.data['access']}")
        return pair.data["access"]

    reset()
    old_access = login()
    foods = api_client.get("/api/v1/foods", {"q": "E2E"})
    assert foods.status_code == 200, foods.data
    assert [row["name"] for row in foods.data["items"]] == ["E2E oats"]
    assert foods.data["provider_failures"] == []
    assert list(FoodProvider.objects.filter(enabled=True).values_list("slug", flat=True)) == [
        "user-entered"
    ]
    food = custom(api_client, name="Disposable food")
    meal = api_client.post(
        "/api/v1/meals", meal_request(food), format="json", HTTP_IDEMPOTENCY_KEY="seed-reset-check"
    )
    assert meal.status_code == 201, meal.data
    tag = api_client.get("/api/v1/tags").data["items"][0]
    entry = api_client.post(
        "/api/v1/glucose-entries",
        {
            "value": 6.4,
            "unit": "mmol/L",
            "context": "fasting",
            "measured_at": "2026-11-09T10:00:00Z",
            "note": "Disposable note",
            "tag_ids": [tag["id"]],
        },
        format="json",
    )
    assert entry.status_code == 201, entry.data

    reset()
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {old_access}")
    assert api_client.get("/api/v1/me/").status_code == 401
    login()
    assert AccountProfile.objects.count() == 1
    for route in ("glucose-entries", "meals"):
        result = api_client.get(f"/api/v1/{route}")
        assert result.status_code == 200, result.data
        assert result.data["items"] == []
    assert [row["name"] for row in api_client.get("/api/v1/tags").data["items"]] == ["Morning walk"]
    assert [row["name"] for row in api_client.get("/api/v1/foods", {"q": "E2E"}).data["items"]] == [
        "E2E oats"
    ]


def test_failed_e2e_seed_rolls_back_the_reset(monkeypatch, profile_factory):
    profile = profile_factory()
    monkeypatch.setenv("APP_ENVIRONMENT", "e2e")
    monkeypatch.setenv("VERIWELL_E2E_ENABLED", "1")
    monkeypatch.setenv("E2E_ACCOUNT_PASSWORD", "weak")

    with pytest.raises(ValidationError):
        call_command("e2e_seed", reset=True, database_name=connection.settings_dict["NAME"])

    assert AccountProfile.objects.filter(pk=profile.pk).exists()
