"""Capture actual serialized responses; mobile validates these with its runtime schemas."""

import json
import os
from datetime import UTC, datetime
from pathlib import Path

import pytest

from tests.factories import TEST_PASSWORD
from tests.helpers import custom, meal_request

pytestmark = [
    pytest.mark.django_db(transaction=True),
    pytest.mark.integration,
    pytest.mark.usefixtures("meal_reference_data"),
]


def test_mobile_contract_samples_are_produced_by_authenticated_api_flows(
    api_client, monkeypatch, tmp_path
):
    samples = {}

    def capture(kind, response, expected=200):
        assert response.status_code == expected, response.data
        samples[kind] = response.json()
        return samples[kind]

    credentials = {"email": "mobile-contract@example.test", "password": TEST_PASSWORD}
    capture(
        "registration",
        api_client.post(
            "/api/v1/auth/register/",
            {**credentials, "displayName": "Synthetic contract user"},
            format="json",
        ),
        201,
    )
    pair = capture("tokens", api_client.post("/api/v1/auth/token/", credentials, format="json"))
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {pair['access']}")
    capture("profile", api_client.get("/api/v1/me/"))
    capture(
        "authError",
        api_client.post("/api/v1/auth/token/", {**credentials, "password": "wrong"}, format="json"),
        400,
    )
    tag = capture(
        "tag", api_client.post("/api/v1/tags", {"name": "Morning walk"}, format="json"), 201
    )
    reading = {
        "value": 6.4,
        "unit": "mmol/L",
        "context": "fasting",
        "measured_at": "2026-11-09T10:00:00Z",
        "tag_ids": [tag["id"]],
        "note": "Synthetic note",
    }
    capture("glucoseEntry", api_client.post("/api/v1/glucose-entries", reading, format="json"), 201)
    capture("glucosePage", api_client.get("/api/v1/glucose-entries"))
    capture("tagPage", api_client.get("/api/v1/tags"))
    capture(
        "glucoseError",
        api_client.post("/api/v1/glucose-entries", {**reading, "value": 0}, format="json"),
        422,
    )
    food = custom(api_client)
    capture("providers", api_client.get("/api/v1/food-providers"))
    capture("foodPage", api_client.get("/api/v1/foods", {"q": "Test", "sources": "user-entered"}))
    capture("symptoms", api_client.get("/api/v1/symptoms"))
    capture("displayPreferences", api_client.get("/api/v1/me/nutrition-display-preferences"))
    draft = meal_request(food)
    capture("mealPreview", api_client.post("/api/v1/meal-previews", draft, format="json"))
    meal = capture(
        "meal",
        api_client.post(
            "/api/v1/meals", draft, format="json", HTTP_IDEMPOTENCY_KEY="contract-save"
        ),
        201,
    )
    capture("mealPage", api_client.get("/api/v1/meals"))
    capture(
        "mealError",
        api_client.patch(
            f"/api/v1/meals/{meal['id']}",
            {"name": "Stale edit"},
            format="json",
            HTTP_IF_MATCH='"99"',
        ),
        412,
    )
    monkeypatch.setattr("today.views.timezone.now", lambda: datetime(2026, 11, 9, 12, tzinfo=UTC))
    capture("todayPreferences", api_client.get("/api/v1/me/today-preferences"))
    capture(
        "today",
        api_client.get(
            "/api/v1/today",
            {
                "timezone": "UTC",
                "glucose_low_mg_dl": "72",
                "glucose_high_mg_dl": "180",
            },
        ),
    )
    destination = Path(os.environ.get("MOBILE_CONTRACT_OUTPUT") or tmp_path / "responses.json")
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(samples, indent=2) + "\n")
