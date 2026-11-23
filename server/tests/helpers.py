"""Shared API setup; authentication is exercised rather than bypassed."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from typing import Any
from uuid import uuid4

from django.db import close_old_connections, connection, connections
from rest_framework.test import APIClient

from meals.contract import schema
from tests.factories import TEST_PASSWORD, AccountProfileFactory

TAGS_URL = "/api/v1/tags"
ENTRIES_URL = "/api/v1/glucose-entries"


def authenticated_client(profile):
    client = APIClient()
    token = client.post(
        "/api/v1/auth/token/",
        {"email": profile.email, "password": TEST_PASSWORD},
        format="json",
    )
    assert token.status_code == 200, token.data
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token.data['access']}")
    return client, token.data


def account(name="owner"):
    profile = AccountProfileFactory(user__username=f"{name}@example.test", display_name=name)
    client, _ = authenticated_client(profile)
    return client, profile


def custom_request(name="Test food", *, carbs="30", protein="20", fat="10", energy="1000"):
    nutrients = []
    for code, value in {"CHOAVL": carbs, "PROT": protein, "FAT": fat, "ENERC": energy}.items():
        nutrients.append(
            {
                "component_code": code,
                "value_per_100": value,
                "status": "known" if value is not None else "missing",
                "original_label": None,
                "missing_reason": "not_reported" if value is None else None,
            }
        )
    return {
        "name": name,
        "basis_unit": "g",
        "nutrients": nutrients,
        "portions": [
            {
                "code": "PORTM",
                "kind": "size",
                "label": "Medium",
                "quantity": "1",
                "unit": "serving",
                "grams": "180",
                "millilitres": None,
                "estimated": True,
            }
        ],
        "density_g_per_ml": None,
        "preparation": "raw",
    }


def custom(client, **kwargs):
    response = client.post("/api/v1/custom-foods", custom_request(**kwargs), format="json")
    assert response.status_code == 201, response.data
    schema("CustomFood").validate(response.data)
    return response.data


def meal_request(food, *, portion=None):
    return {
        "name": "Lunch",
        "logged_at": "2026-11-09T13:00:00+02:00",
        "timezone": "Europe/Helsinki",
        "meal_type": "lunch",
        "notes": None,
        "symptoms_answer": "unanswered",
        "symptoms": [],
        "ingredients": [
            {
                "entry_id": str(uuid4()),
                "source_record_id": food["food"]["source_record_id"],
                "portion": portion or {"kind": "measured", "quantity": "100", "unit": "g"},
                "cooking_method": "raw",
                "cooking_note": None,
                "origin": "custom",
                "scanned_gtin": None,
                "suggestion_id": None,
            }
        ],
        "image_ids": [],
        "analysis_reviews": [],
    }


def save(client, request, key=None):
    result = client.post(
        "/api/v1/meals", request, format="json", HTTP_IDEMPOTENCY_KEY=key or str(uuid4())
    )
    assert result.status_code == 201, result.data
    schema("Meal").validate(result.data)
    return result


def create_tag(client: APIClient, name: str) -> str:
    response = client.post(TAGS_URL, {"name": name}, format="json")
    assert response.status_code == 201, response.data
    return str(response.data["id"])


def create_entry(
    client: APIClient,
    *,
    value: int | str = 112,
    unit: str = "mg/dL",
    measured_at: str = "2026-10-16T08:30:00Z",
    context: str = "fasting",
    tag_ids: list[str] | None = None,
) -> dict[str, Any]:
    response = client.post(
        ENTRIES_URL,
        {
            "value": value,
            "unit": unit,
            "measured_at": measured_at,
            "context": context,
            "tag_ids": tag_ids or [],
        },
        format="json",
    )
    assert response.status_code == 201, response.data
    return response.data


def race_requests(access_token, requests):
    """Start independent HTTP requests together; bound database/barrier waits."""
    barrier = Barrier(len(requests), timeout=30)

    def send(request):
        close_old_connections()
        try:
            with connection.cursor() as cursor:
                cursor.execute("SET statement_timeout = '15s'")
                cursor.execute("SET lock_timeout = '10s'")
            client = APIClient()
            client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")
            method, path, data, headers = request
            barrier.wait()
            return getattr(client, method)(path, data, format="json", **headers)
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=len(requests)) as executor:
        return list(executor.map(send, requests, timeout=60))
