from decimal import Decimal

import pytest

from glucose.models import GlucoseEntry
from tests.factories import DeviceGlucoseEntryFactory
from tests.helpers import create_entry, create_tag

pytestmark = [pytest.mark.django_db(transaction=True), pytest.mark.integration]


def test_rejected_tag_replacement_does_not_partially_change_a_reading(
    profile_factory, login_client
):
    owner, _ = login_client(profile_factory())
    other, _ = login_client(profile_factory())
    own_tag = create_tag(owner, "Own tag")
    other_tag = create_tag(other, "Other account tag")
    entry = create_entry(owner, tag_ids=[own_tag])
    path = f"/api/v1/glucose-entries/{entry['id']}"

    rejected = owner.patch(
        path,
        {"value": "7.25", "unit": "mmol/L", "note": "Must not persist", "tag_ids": [other_tag]},
        format="json",
    )

    assert rejected.status_code == 422
    assert rejected.data["error"]["code"] == "VALIDATION_ERROR"
    assert owner.get(path).data == entry
    history = owner.get("/api/v1/glucose-entries")
    assert history.status_code == 200
    assert history.data["items"] == [entry]
    assert other.get(f"/api/v1/glucose-entries/{entry['id']}").status_code == 404


def test_device_reading_can_be_read_but_cannot_be_changed_or_deleted(
    profile_factory, login_client, tenant_context
):
    profile = profile_factory()
    owner, _ = login_client(profile)
    with tenant_context(profile):
        device = DeviceGlucoseEntryFactory.create(user=profile)
    path = f"/api/v1/glucose-entries/{device.id}"
    before = owner.get(path)
    assert before.status_code == 200
    assert before.data["source"] == "device"

    for response in (
        owner.patch(path, {"note": "Must not persist"}, format="json"),
        owner.delete(path),
    ):
        assert response.status_code == 409
        assert response.data["error"]["code"] == "DEVICE_ENTRY_READ_ONLY"

    after = owner.get(path)
    assert after.status_code == 200
    assert after.data == before.data


def test_history_keeps_equal_timestamp_readings_when_a_newer_reading_is_added(
    profile_factory, login_client
):
    owner, _ = login_client(profile_factory())
    original = [create_entry(owner) for _ in range(3)]
    expected = sorted((row["id"] for row in original), reverse=True)
    first = owner.get("/api/v1/glucose-entries", {"limit": 1})
    assert first.status_code == 200
    assert [row["id"] for row in first.data["items"]] == expected[:1]
    newer = create_entry(owner, measured_at="2026-10-17T08:30:00Z")

    seen = [first.data["items"][0]["id"]]
    cursor = first.data["next_cursor"]
    for _ in range(2):
        assert cursor is not None
        page = owner.get("/api/v1/glucose-entries", {"limit": 1, "cursor": cursor})
        assert page.status_code == 200, page.data
        seen.extend(row["id"] for row in page.data["items"])
        cursor = page.data["next_cursor"]

    assert seen == expected
    assert cursor is None
    assert newer["id"] not in seen


def test_metadata_edits_preserve_the_original_glucose_value_and_unit(
    profile_factory, login_client, tenant_context
):
    profile = profile_factory()
    owner, _ = login_client(profile)
    entry = create_entry(owner, value="5.55", unit="mmol/L")
    path = f"/api/v1/glucose-entries/{entry['id']}"

    edited = owner.patch(path, {"note": "Metadata change only"}, format="json")

    assert edited.status_code == 200, edited.data
    assert edited.data["value"] == Decimal("99.900")
    with tenant_context(profile):
        stored = GlucoseEntry.objects.get(pk=entry["id"])
        assert stored.original_value == Decimal("5.55000")
        assert stored.original_unit == "mmol/L"
        assert stored.glucose_mg_dl == Decimal("99.900")
    rejected = owner.patch(path, {"value": "6.10"}, format="json")
    assert rejected.status_code == 422
    assert owner.get(path).data == edited.data


def test_request_tenant_context_cannot_leak_into_another_account_or_outside_a_request(
    profile_factory, login_client, api_client
):
    owner, _ = login_client(profile_factory())
    other, _ = login_client(profile_factory())
    entry = create_entry(owner)

    assert owner.get("/api/v1/glucose-entries").data["items"] == [entry]
    # Without a request-local tenant, PostgreSQL must hide even this role's own rows.
    assert GlucoseEntry.objects.count() == 0
    assert api_client.get("/api/v1/glucose-entries").status_code == 401
    assert other.get("/api/v1/glucose-entries").data["items"] == []
    assert other.get(f"/api/v1/glucose-entries/{entry['id']}").status_code == 404
    assert GlucoseEntry.objects.count() == 0
    assert owner.get("/api/v1/glucose-entries").data["items"] == [entry]
