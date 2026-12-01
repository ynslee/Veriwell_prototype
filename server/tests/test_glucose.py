from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from threading import Barrier
from uuid import UUID

import pytest
from django.db import IntegrityError, close_old_connections, connection, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from glucose.models import GlucoseEntry
from tests.helpers import create_entry, create_tag

REGISTER_URL = "/api/v1/auth/register/"
TOKEN_URL = "/api/v1/auth/token/"
TAGS_URL = "/api/v1/tags"
ENTRIES_URL = "/api/v1/glucose-entries"
PASSWORD = "A-long-unrelated-passphrase-724!"


def create_account(client: APIClient, email: str) -> tuple[APIClient, str]:
    registration = client.post(
        REGISTER_URL,
        {"email": email, "password": PASSWORD, "displayName": "Glucose Test"},
        format="json",
    )
    assert registration.status_code == 201, registration.data
    profile_id = str(registration.data["id"])
    token = client.post(
        TOKEN_URL,
        {"email": email, "password": PASSWORD},
        format="json",
    )
    assert token.status_code == 200, token.data
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token.data['access']}")
    return client, profile_id


@pytest.mark.django_db
def test_tag_usage_counts_cover_owned_history_and_follow_association_changes(
    client: APIClient,
) -> None:
    client, _ = create_account(client, "tag-ranking@example.test")
    unused_tag = create_tag(client, "Unused")
    used_tag = create_tag(client, "Frequently used")
    older = (timezone.now() - timedelta(days=30)).isoformat()
    old_entry = create_entry(client, measured_at=older, tag_ids=[used_tag])
    recent_entry = create_entry(client, tag_ids=[used_tag])
    other, _ = create_account(APIClient(), "other-tag-ranking@example.test")
    other_tag = create_tag(other, "Other user's tag")
    create_entry(other, tag_ids=[other_tag])

    # Counts include older readings even when the caller requests one tag per page.
    first_page = client.get(TAGS_URL, {"limit": 1})
    assert first_page.status_code == 200
    assert first_page.data["items"][0]["id"] == unused_tag
    assert first_page.data["items"][0]["usage_count"] == 0
    second_page = client.get(TAGS_URL, {"limit": 1, "cursor": first_page.data["next_cursor"]})
    assert second_page.status_code == 200
    assert second_page.data["items"][0]["id"] == used_tag
    assert second_page.data["items"][0]["usage_count"] == 2
    assert second_page.data["next_cursor"] is None

    response = client.patch(f"{ENTRIES_URL}/{recent_entry['id']}", {"tag_ids": []}, format="json")
    assert response.status_code == 200
    counts = {tag["id"]: tag["usage_count"] for tag in client.get(TAGS_URL).data["items"]}
    assert counts == {unused_tag: 0, used_tag: 1}
    assert client.delete(f"{ENTRIES_URL}/{old_entry['id']}").status_code == 204
    assert client.get(TAGS_URL, {"search": "Frequently"}).data["items"][0]["usage_count"] == 0


@pytest.mark.django_db
def test_glucose_rejects_older_log_dates_but_preserves_existing_timestamps(
    client: APIClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    client, _ = create_account(client, "glucose-date-limit@example.test")
    now = datetime(2026, 11, 23, 12, tzinfo=UTC)
    monkeypatch.setattr("common.log_dates.timezone.now", lambda: now)
    old = "2021-11-22T23:59:59Z"
    response = client.post(
        ENTRIES_URL,
        {"value": 112, "unit": "mg/dL", "context": "fasting", "measured_at": old},
        format="json",
    )
    assert response.status_code == 422, response.data
    cutoff = "2021-11-23T00:00:00Z"
    entry = create_entry(client, measured_at=cutoff)
    url = f"{ENTRIES_URL}/{entry['id']}"
    assert client.patch(url, {"measured_at": old}, format="json").status_code == 422

    now += timedelta(days=1)
    edited = client.patch(url, {"measured_at": cutoff, "note": "Updated"}, format="json")
    assert edited.status_code == 200, edited.data
    assert edited.data["measured_at"] == cutoff


@pytest.mark.django_db
def test_recent_tag_usage_uses_measurement_time_in_inclusive_seven_day_window(
    client: APIClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    client, _ = create_account(client, "recent-tag-ranking@example.test")
    tag_id = create_tag(client, "Walk")
    for measured_at in (
        "2026-10-16T11:59:59.999Z",  # Just outside the lower boundary.
        "2026-10-16T15:00:00+03:00",  # Exactly seven days ago, using an offset.
        "2026-10-23T12:00:00Z",  # Exactly now.
        "2026-10-23T12:00:00.001Z",  # Future measurements do not count.
    ):
        create_entry(client, measured_at=measured_at, tag_ids=[tag_id])
    monkeypatch.setattr(
        "glucose.views.timezone.now", lambda: datetime(2026, 10, 23, 12, tzinfo=UTC)
    )

    response = client.get(TAGS_URL)
    assert response.status_code == 200
    assert response.data["items"][0]["usage_count"] == 4
    assert response.data["items"][0]["recent_usage_count"] == 2

    assert client.delete(f"{TAGS_URL}/{tag_id}").status_code == 204
    archived = client.get(TAGS_URL, {"include_archived": "true"})
    assert archived.data["items"][0]["recent_usage_count"] == 2


@pytest.mark.django_db
def test_entry_converts_exact_decimal_to_canonical_mg_dl(client: APIClient) -> None:
    client, _ = create_account(client, "glucose-decimal@example.test")

    response = client.post(
        ENTRIES_URL,
        {
            "value": "5.55",
            "unit": "mmol/L",
            "measured_at": "2026-10-16T08:30:00+03:00",
            "context": "after_meal",
        },
        format="json",
    )

    assert response.status_code == 201, response.data
    assert Decimal(str(response.data["value"])) == Decimal("99.90")
    assert response.data["unit"] == "mg/dL"
    assert response.data["measured_at"] == "2026-10-16T05:30:00Z"
    assert response.data["source"] == "manual"
    assert UUID(response.data["id"])
    entry = GlucoseEntry.objects.get(pk=response.data["id"])
    assert entry.glucose_mg_dl == Decimal("99.900")
    assert entry.original_value == Decimal("5.55000")
    assert entry.original_unit == "mmol/L"


@pytest.mark.django_db
def test_entry_response_preserves_three_decimal_canonical_value(client: APIClient) -> None:
    client, _ = create_account(client, "glucose-response-precision@example.test")
    created = create_entry(client)
    GlucoseEntry.objects.filter(pk=str(created["id"])).update(glucose_mg_dl=Decimal("112.125"))

    response = client.get(f"{ENTRIES_URL}/{created['id']}")

    assert response.status_code == 200, response.data
    assert Decimal(str(response.data["value"])) == Decimal("112.125")


@pytest.mark.django_db
def test_glucose_storage_columns_have_required_precision_and_nullability() -> None:
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT column_name, data_type, numeric_precision, numeric_scale, is_nullable "
            "FROM information_schema.columns "
            "WHERE table_name = 'glucose_entries' AND column_name IN "
            "('glucose_mg_dl', 'original_value', 'original_unit')"
        )
        columns = {row[0]: row[1:] for row in cursor.fetchall()}

    assert columns["glucose_mg_dl"] == ("numeric", 8, 3, "NO")
    assert columns["original_value"] == ("numeric", 12, 5, "NO")
    assert columns["original_unit"] == ("character varying", None, None, "NO")


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("value", "unit", "measured_at", "source"),
    [
        ("5.555", "mmol/L", "2026-10-16T08:30:00Z", "manual"),
        ("0", "mg/dL", "2026-10-16T08:30:00Z", "manual"),
        ("100", "mg/dL", "2026-10-16T08:30:00", "manual"),
        ("100", "mg/dL", "2026-10-16T08:30:00Z", "device"),
    ],
)
def test_create_rejects_precision_nonpositive_naive_and_device_entries(
    client: APIClient,
    value: str,
    unit: str,
    measured_at: str,
    source: str,
) -> None:
    client, _ = create_account(client, f"invalid-{value}-{source}@example.test")

    response = client.post(
        ENTRIES_URL,
        {
            "value": value,
            "unit": unit,
            "measured_at": measured_at,
            "context": "fasting",
            "source": source,
        },
        format="json",
    )

    assert response.status_code == 422
    assert response.data["error"]["code"] == "VALIDATION_ERROR"


@pytest.mark.django_db
def test_tag_normalization_archival_and_restore_conflict(client: APIClient) -> None:
    client, _ = create_account(client, "tags-lifecycle@example.test")
    tag_id = create_tag(client, "  Poor Sleep  ")

    duplicate = client.post(TAGS_URL, {"name": "poor sleep"}, format="json")
    assert duplicate.status_code == 409
    assert duplicate.data["error"]["code"] == "TAG_ALREADY_EXISTS"
    assert duplicate.data["error"]["details"] == {"id": tag_id, "archived": False}

    archived = client.delete(f"{TAGS_URL}/{tag_id}")
    assert archived.status_code == 204
    active_tags = client.get(TAGS_URL)
    all_tags = client.get(TAGS_URL, {"include_archived": "true"})
    assert active_tags.data == {"items": [], "next_cursor": None}
    assert all_tags.data["items"][0]["archived_at"] is not None

    archived_duplicate = client.post(TAGS_URL, {"name": "poor sleep"}, format="json")
    assert archived_duplicate.status_code == 409
    assert archived_duplicate.data["error"]["details"] == {"id": tag_id, "archived": True}

    restored = client.post(f"{TAGS_URL}/{tag_id}/restore")
    assert restored.status_code == 200
    assert restored.data["archived_at"] is None


@pytest.mark.django_db
def test_entry_crud_tag_replacement_and_archived_tag_retention(client: APIClient) -> None:
    client, _ = create_account(client, "glucose-crud@example.test")
    first_tag = create_tag(client, "Poor sleep")
    second_tag = create_tag(client, "Stress")
    entry = create_entry(client, tag_ids=[first_tag])
    entry_id = str(entry["id"])

    replaced = client.patch(
        f"{ENTRIES_URL}/{entry_id}",
        {"note": "Stressful morning", "tag_ids": [second_tag]},
        format="json",
    )
    assert replaced.status_code == 200, replaced.data
    assert replaced.data["tag_ids"] == [second_tag]

    assert client.delete(f"{TAGS_URL}/{second_tag}").status_code == 204
    note_only = client.patch(
        f"{ENTRIES_URL}/{entry_id}",
        {"note": "Renamed note"},
        format="json",
    )
    assert note_only.status_code == 200
    assert note_only.data["tag_ids"] == [second_tag]

    new_assignment = client.patch(
        f"{ENTRIES_URL}/{entry_id}",
        {"tag_ids": [first_tag]},
        format="json",
    )
    assert new_assignment.status_code == 200
    assert new_assignment.data["tag_ids"] == [first_tag]

    detail = client.get(f"{ENTRIES_URL}/{entry_id}")
    assert detail.status_code == 200
    assert detail.data["note"] == "Renamed note"
    deleted = client.delete(f"{ENTRIES_URL}/{entry_id}")
    assert deleted.status_code == 204
    assert client.get(f"{TAGS_URL}?include_archived=true").data["items"]


@pytest.mark.django_db
def test_history_filters_cursor_and_foreign_resources_are_isolated(client: APIClient) -> None:
    first, _ = create_account(client, "owner-one@example.test")
    own_tag = create_tag(first, "Sleep")
    old_entry = create_entry(
        first,
        measured_at="2026-10-15T22:00:00Z",
        context="fasting",
        tag_ids=[own_tag],
    )
    new_entry = create_entry(
        first,
        measured_at="2026-10-16T08:30:00Z",
        context="after_meal",
        tag_ids=[own_tag],
    )
    second, _ = create_account(APIClient(), "owner-two@example.test")
    second_tag = create_tag(second, "Other")
    foreign_entry = create_entry(second, tag_ids=[second_tag])

    filtered = first.get(
        ENTRIES_URL,
        {
            "from": "2026-10-16T00:00:00Z",
            "to": "2026-10-17T00:00:00Z",
            "context": "after_meal",
            "tag_ids": own_tag,
            "tag_match": "all",
            "limit": 1,
        },
    )
    assert filtered.status_code == 200, filtered.data
    assert [item["id"] for item in filtered.data["items"]] == [new_entry["id"]]
    assert filtered.data["next_cursor"] is None

    history = first.get(ENTRIES_URL, {"limit": 1})
    assert history.status_code == 200
    assert history.data["items"][0]["id"] == new_entry["id"]
    assert history.data["next_cursor"]
    next_page = first.get(ENTRIES_URL, {"limit": 1, "cursor": history.data["next_cursor"]})
    assert [item["id"] for item in next_page.data["items"]] == [old_entry["id"]]

    assert first.get(f"{ENTRIES_URL}/{foreign_entry['id']}").status_code == 404
    assert (
        first.patch(
            f"{ENTRIES_URL}/{foreign_entry['id']}",
            {"note": "forbidden"},
            format="json",
        ).status_code
        == 404
    )
    assert first.delete(f"{ENTRIES_URL}/{foreign_entry['id']}").status_code == 404
    assert (
        first.patch(
            f"{TAGS_URL}/{second_tag}", {"name": "Attempted edit"}, format="json"
        ).status_code
        == 404
    )
    rejected_tag = first.patch(
        f"{ENTRIES_URL}/{old_entry['id']}",
        {"tag_ids": [second_tag]},
        format="json",
    )
    assert rejected_tag.status_code == 422


@pytest.mark.django_db
def test_filter_rejects_invalid_range_and_cursor(client: APIClient) -> None:
    client, _ = create_account(client, "glucose-filter-errors@example.test")

    invalid_range = client.get(
        ENTRIES_URL,
        {"from": "2026-10-17T00:00:00Z", "to": "2026-10-16T00:00:00Z"},
    )
    invalid_cursor = client.get(ENTRIES_URL, {"cursor": "not-a-cursor"})

    assert invalid_range.status_code == 422
    assert invalid_cursor.status_code == 422


@pytest.mark.django_db(transaction=True)
def test_concurrent_tag_create_does_not_exceed_active_limit(client: APIClient) -> None:
    client, _ = create_account(client, "tag-concurrency@example.test")
    for index in range(29):
        assert client.post(TAGS_URL, {"name": f"Tag {index}"}, format="json").status_code == 201
    token = client.post(
        TOKEN_URL,
        {"email": "tag-concurrency@example.test", "password": PASSWORD},
        format="json",
    )
    access_token = token.data["access"]
    barrier = Barrier(2)

    def create_concurrently(name: str) -> int:
        close_old_connections()
        api_client = APIClient()
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")
        barrier.wait()
        response = api_client.post(TAGS_URL, {"name": name}, format="json")
        close_old_connections()
        return response.status_code

    with ThreadPoolExecutor(max_workers=2) as executor:
        results = list(executor.map(create_concurrently, ("Race A", "Race B")))

    assert sorted(results) == [201, 409]
    tags = client.get(TAGS_URL, {"limit": 100})
    assert tags.status_code == 200
    assert len(tags.data["items"]) == 30


@pytest.mark.django_db(transaction=True)
def test_rls_policies_and_composite_foreign_keys_are_enabled(client: APIClient) -> None:
    client, profile_id = create_account(client, "rls-check@example.test")
    tag_id = create_tag(client, "RLS tag")
    create_entry(client, tag_ids=[tag_id])

    with transaction.atomic():
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT rolbypassrls, rolsuper FROM pg_roles WHERE rolname = current_user"
            )
            bypass_rls, is_superuser = cursor.fetchone()
            if bypass_rls or is_superuser:
                pytest.skip(
                    "RLS enforcement requires a PostgreSQL role without BYPASSRLS or superuser."
                )
            cursor.execute(
                "SELECT relrowsecurity, relforcerowsecurity FROM pg_class "
                "WHERE oid = 'glucose_entries'::regclass"
            )
            assert cursor.fetchone() == (True, True)
            cursor.execute("SELECT set_config('veriwell.user_id', '', true)")
            cursor.execute("SELECT count(*) FROM glucose_entries")
            assert cursor.fetchone()[0] == 0
            cursor.execute("SELECT set_config('veriwell.user_id', %s, true)", [profile_id])
            cursor.execute("SELECT count(*) FROM glucose_entries")
            assert cursor.fetchone()[0] == 1


@pytest.mark.django_db(transaction=True)
def test_composite_foreign_key_rejects_cross_owner_entry_tag(client: APIClient) -> None:
    first, profile_id = create_account(client, "composite-owner@example.test")
    entry = create_entry(first)
    second, _ = create_account(APIClient(), "composite-other@example.test")
    other_tag_id = create_tag(second, "Other owner tag")

    with pytest.raises(IntegrityError):
        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT set_config('veriwell.user_id', %s, true)",
                    [profile_id],
                )
                cursor.execute(
                    "INSERT INTO glucose_entry_tags (user_id, glucose_entry_id, tag_id) "
                    "VALUES (%s, %s, %s)",
                    [profile_id, str(entry["id"]), other_tag_id],
                )
