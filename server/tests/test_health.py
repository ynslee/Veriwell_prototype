from unittest.mock import MagicMock, patch

import pytest
from django.db import OperationalError
from django.test import Client


@pytest.fixture
def client() -> Client:
    return Client()


def test_liveness_does_not_require_database(client: Client) -> None:
    response = client.get("/health/live")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@pytest.mark.django_db
def test_readiness_checks_database(client: Client) -> None:
    response = client.get("/health/ready")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@patch("common.views.connections")
def test_readiness_hides_database_failure_details(
    mock_connections: MagicMock, client: Client
) -> None:
    mock_connections.__getitem__.return_value.cursor.side_effect = OperationalError(
        "database unavailable"
    )

    response = client.get("/health/ready")

    assert response.status_code == 503
    assert response.json() == {"status": "unavailable"}
    assert b"database unavailable" not in response.content


def test_openapi_schema_is_available(client: Client) -> None:
    response = client.get("/api/schema/")

    assert response.status_code == 200
    assert "application/vnd.oai.openapi" in response["Content-Type"]
    assert b"title: VeriWell API" in response.content
