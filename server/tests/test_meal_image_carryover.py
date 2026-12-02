"""HTTP acceptance and failure/race coverage for independent meal-image copies."""

from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from datetime import timedelta
from threading import Barrier
from unittest.mock import Mock
from uuid import uuid4

import pytest
from django.core.management import call_command
from django.db import IntegrityError, connection, connections, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from images.analysis import AnalysisResult
from images.models import (
    AnalysisJob,
    Image,
    ImageAnalysisResult,
    ImageCopyReservation,
    ImageDeletionJob,
)
from images.services import owner_transaction
from images.services.results import store_result
from images.storage import StorageUnavailable
from meals.contract import schema
from meals.models import Meal, MealAuditEvent, MealRevision
from tests.helpers import account, custom, meal_request, save
from tests.test_images import image_bytes, upload
from tests.test_images import objects as objects

pytestmark = [
    pytest.mark.django_db(transaction=True),
    pytest.mark.usefixtures("meal_reference_data", "copy_storage"),
]


@pytest.fixture
def copy_storage(objects, monkeypatch):
    from images.services import ImageStorage

    def copy(self, source, destination, content_type):
        assert not connection.in_atomic_block
        assert source != destination
        assert destination not in objects
        objects[destination] = objects[source]

    monkeypatch.setattr(ImageStorage, "copy", copy, raising=False)
    monkeypatch.setattr("meals.copying.ImageStorage", ImageStorage)
    return ImageStorage


@pytest.fixture
def source(objects):
    client, owner = account()
    food = custom(client, carbs=None)
    photo = upload(client)
    assert photo.status_code == 201, photo.data
    payload = {**meal_request(food), "image_ids": [photo.data["id"]]}
    saved = save(client, payload)
    with owner_transaction(owner):
        image = Image.objects.get(pk=photo.data["id"])
    result = store_result(
        owner, image.pk, image.sha256, AnalysisResult("qa-fixture", {"foods": [{"name": "Rice"}]})
    )
    assert result is not None
    saved.data = client.get(saved["Location"]).data
    return client, owner, saved, image, payload, food


def copy_request(client, source, changes=None, *, key=None, revision=None):
    return client.post(
        f"/api/v1/meals/{source.data['id']}/copy",
        {"name": "Copied lunch"} if changes is None else changes,
        format="json",
        HTTP_IF_MATCH=source["ETag"] if revision is None else revision,
        HTTP_IDEMPOTENCY_KEY=key or str(uuid4()),
    )


def copied(client, source, changes=None, **kwargs):
    response = copy_request(client, source, changes, **kwargs)
    assert response.status_code == 201, response.data
    schema("Meal").validate(response.data)
    assert response["Location"] == f"/api/v1/meals/{response.data['id']}"
    assert response["ETag"] == '"1"'
    return response


def patch(client, meal, changes):
    response = client.patch(meal["Location"], changes, format="json", HTTP_IF_MATCH=meal["ETag"])
    assert response.status_code == 200, response.data
    return response


def remap_identifiers(value, mapping):
    if isinstance(value, list):
        return [remap_identifiers(item, mapping) for item in value]
    if isinstance(value, dict):
        return {key: remap_identifiers(item, mapping) for key, item in value.items()}
    return mapping.get(value, value) if isinstance(value, str) else value


def assert_frozen_snapshots_preserved(original, copied):
    """Compare every saved value, remapping only the newly allocated identities."""
    assert len(original["ingredients"]) == len(copied["ingredients"])
    mapping = {}
    for old, new in zip(original["ingredients"], copied["ingredients"], strict=True):
        for field in ("id", "entry_id"):
            mapping[old[field]] = new[field]
        for old_nutrient, new_nutrient in zip(old["nutrients"], new["nutrients"], strict=True):
            mapping[old_nutrient["id"]] = new_nutrient["id"]
    assert remap_identifiers(original["ingredients"], mapping) == copied["ingredients"]
    assert remap_identifiers(original["nutrition"], mapping) == copied["nutrition"]


def test_unchanged_copy_has_independent_rows_objects_snapshots_and_results_without_analysis(
    source, objects, copy_storage, monkeypatch
):
    client, owner, saved, image, _, food = source
    # Frozen data must remain usable after the catalogue source disappears.
    assert (
        client.delete(f"/api/v1/custom-foods/{food['id']}", HTTP_IF_MATCH='"1"').status_code == 204
    )
    analyze = Mock(side_effect=AssertionError("Copy must never invoke recognition"))
    enqueue = Mock(side_effect=AssertionError("Copy must never enqueue recognition"))
    monkeypatch.setattr("images.analysis.analyze", analyze)
    monkeypatch.setattr(AnalysisJob.objects, "create", enqueue)
    read = Mock(side_effect=AssertionError("Copy must not download and re-upload"))
    monkeypatch.setattr(copy_storage, "get", read)
    monkeypatch.setattr(copy_storage, "put", read)
    result = copied(client, saved)
    assert result.data["id"] != saved.data["id"]
    assert result.data["image_ids"] != saved.data["image_ids"]
    assert_frozen_snapshots_preserved(saved.data, result.data)
    old_entries = {row["entry_id"] for row in saved.data["ingredients"]}
    new_entries = {row["entry_id"] for row in result.data["ingredients"]}
    assert old_entries.isdisjoint(new_entries)
    old_snapshots = {n["id"] for row in saved.data["ingredients"] for n in row["nutrients"]}
    new_snapshots = {n["id"] for row in result.data["ingredients"] for n in row["nutrients"]}
    assert old_snapshots.isdisjoint(new_snapshots)
    assert set(result.data["nutrition"]["derivation"]["input_snapshot_ids"]) == new_snapshots
    for nutrient in result.data["nutrition"]["nutrients"]:
        assert set(nutrient["missing_entry_ids"]) <= new_entries
    old_result, new_result = (
        saved.data["image_analysis_results"][0],
        result.data["image_analysis_results"][0],
    )
    assert new_result == {
        **old_result,
        "id": new_result["id"],
        "image_id": result.data["image_ids"][0],
        "copied_from_id": old_result["id"],
        "created_at": new_result["created_at"],
    }
    assert new_result["id"] != old_result["id"]
    assert new_result["status"] == "current"
    with owner_transaction(owner):
        duplicate = Image.objects.get(pk=result.data["image_ids"][0])
        assert duplicate.meal_id != image.meal_id
        assert duplicate.storage_key != image.storage_key
        assert duplicate.upload_id != image.upload_id
        for field in ("content_type", "sha256", "size", "width", "height"):
            assert getattr(duplicate, field) == getattr(image, field)
        assert objects[duplicate.storage_key] == objects[image.storage_key] == image_bytes()
        assert AnalysisJob.objects.count() == 1
        assert ImageAnalysisResult.objects.count() == 2
        assert not ImageCopyReservation.objects.exists()
    assert client.get(saved["Location"]).data == saved.data
    assert len(objects) == 2
    analyze.assert_not_called()
    enqueue.assert_not_called()
    read.assert_not_called()


@pytest.mark.parametrize("target", ["source", "copy"])
@pytest.mark.parametrize("operation", ["replace", "remove", "delete"])
def test_editing_or_deleting_either_instance_preserves_the_other(
    source, objects, target, operation
):
    client, owner, saved, image, _, _ = source
    duplicate = copied(client, saved)
    edited, untouched = (saved, duplicate) if target == "source" else (duplicate, saved)
    before = deepcopy(untouched.data)
    old_id = edited.data["image_ids"][0]
    if operation == "delete":
        assert client.delete(edited["Location"], HTTP_IF_MATCH=edited["ETag"]).status_code == 204
    else:
        ids = (
            [upload(client, image_bytes(color="blue")).data["id"]] if operation == "replace" else []
        )
        response = patch(client, edited, {"image_ids": ids})
        assert response.data["image_ids"] == ids
        assert_frozen_snapshots_preserved(edited.data, response.data)
        assert response.data["image_analysis_results"][0]["status"] == "outdated"
        call_command("purge_image_deletions", owner=owner.public_id)
    assert client.get(f"/api/v1/images/{old_id}").status_code == 404
    assert client.get(f"/api/v1/images/{old_id}/content").status_code == 404
    assert client.get(untouched["Location"]).data == before
    content = client.get(f"/api/v1/images/{untouched.data['image_ids'][0]}/content")
    assert content.status_code == 200
    assert b"".join(content.streaming_content) == image_bytes()
    with owner_transaction(owner):
        live = Image.objects.get(pk=untouched.data["image_ids"][0])
        assert live.deleted_at is None
        assert objects[live.storage_key] == image_bytes()
        assert Image.objects.get(pk=old_id).purged_at is not None


@pytest.mark.parametrize("image_mode", ["keep", "replace", "remove", "absent"])
@pytest.mark.parametrize("mode", ["edit", "copy"])
def test_ingredients_are_editable_independently_of_image_state(source, image_mode, mode):
    client, owner, saved, image, payload, _ = source
    if image_mode == "absent":
        saved = save(client, {**payload, "image_ids": []})
    changes = {
        "ingredients": [
            {
                **payload["ingredients"][0],
                "portion": {"kind": "measured", "quantity": "175", "unit": "g"},
            }
        ]
    }
    if image_mode == "replace":
        changes["image_ids"] = [upload(client, image_bytes(color="blue")).data["id"]]
    elif image_mode == "remove":
        changes["image_ids"] = []
    response = copied(client, saved, changes) if mode == "copy" else patch(client, saved, changes)
    assert response.data["ingredients"][0]["portion"]["grams"] == "175"
    assert response.data["ingredients"][0]["portion"]["input"]["quantity"] == "175"
    if image_mode in {"remove", "absent"}:
        assert response.data["image_ids"] == []
    elif image_mode == "replace":
        assert response.data["image_ids"] == changes["image_ids"]
    elif mode == "edit":
        assert response.data["image_ids"] == [str(image.pk)]
    else:
        assert len(response.data["image_ids"]) == 1
        assert response.data["image_ids"] != [str(image.pk)]
    if mode == "copy":
        assert client.get(saved["Location"]).data == saved.data


def test_copy_without_retained_photo_copies_results_as_outdated_without_analysis(
    source, monkeypatch
):
    client, owner, saved, _, _, _ = source
    analyze = Mock(side_effect=AssertionError("No analysis on image-free copy"))
    monkeypatch.setattr("images.analysis.analyze", analyze)
    result = copied(client, saved, {"image_ids": []})
    old, new = saved.data["image_analysis_results"][0], result.data["image_analysis_results"][0]
    assert result.data["image_ids"] == []
    assert new["image_id"] is None
    assert new["status"] == "outdated"
    assert new["payload"] == old["payload"]
    assert new["copied_from_id"] == old["id"]
    assert_frozen_snapshots_preserved(saved.data, result.data)
    with owner_transaction(owner):
        assert Image.objects.count() == AnalysisJob.objects.count() == 1
    analyze.assert_not_called()


@pytest.mark.parametrize("image_count", [0, 1, 10])
def test_copy_needs_no_analysis_results_and_preserves_order_at_the_image_limit(
    objects, monkeypatch, image_count
):
    client, owner = account()
    photos = [upload(client, image_bytes(color=(index * 20, 0, 0))) for index in range(image_count)]
    assert all(photo.status_code == 201 for photo in photos)
    ids = [photo.data["id"] for photo in reversed(photos)]
    saved = save(client, {**meal_request(custom(client)), "image_ids": ids})
    analyze = Mock(side_effect=AssertionError("No analysis is required to copy a meal"))
    enqueue = Mock(side_effect=AssertionError("Copy must not add analysis jobs"))
    monkeypatch.setattr("images.analysis.analyze", analyze)
    monkeypatch.setattr(AnalysisJob.objects, "create", enqueue)
    result = copied(client, saved)
    assert len(result.data["image_ids"]) == image_count
    assert result.data["image_analysis_results"] == []
    assert_frozen_snapshots_preserved(saved.data, result.data)
    with owner_transaction(owner):
        for old_id, new_id in zip(ids, result.data["image_ids"], strict=True):
            old, new = Image.objects.get(pk=old_id), Image.objects.get(pk=new_id)
            assert old.pk != new.pk
            assert old.storage_key != new.storage_key
            assert old.sha256 == new.sha256
            assert objects[old.storage_key] == objects[new.storage_key]
        assert AnalysisJob.objects.count() == image_count
        assert Image.objects.count() == image_count * 2
        assert ImageAnalysisResult.objects.count() == 0
    assert len(objects) == image_count * 2
    analyze.assert_not_called()
    enqueue.assert_not_called()


def test_copy_retry_replays_exact_response_without_extra_storage_or_jobs(
    source, objects, copy_storage, monkeypatch
):
    client, owner, saved, _, _, _ = source
    key = str(uuid4())
    first = copied(client, saved, key=key)
    copy = Mock(side_effect=AssertionError("Replay must not perform storage I/O"))
    monkeypatch.setattr(copy_storage, "copy", copy)
    replay = copied(client, saved, key=key)
    assert replay.data == first.data
    assert replay["Location"] == first["Location"]
    assert copy_request(client, saved, {"name": "Changed"}, key=key).status_code == 409
    assert copy_request(client, saved, key=key, revision='"2"').status_code == 409
    assert len(objects) == 2
    with owner_transaction(owner):
        assert Meal.objects.count() == 2
        assert AnalysisJob.objects.count() == 1
    copy.assert_not_called()


@pytest.mark.parametrize(
    "invalid,status",
    [
        ("foreign", 404),
        ("missing", 404),
        ("attached", 409),
        ("deleted", 404),
        ("duplicate", 422),
        ("limit", 422),
    ],
)
def test_invalid_copy_images_never_publish_or_reach_storage(
    source, copy_storage, monkeypatch, invalid, status
):
    client, owner, saved, image, payload, _ = source
    other, _ = account("other")
    foreign = upload(other)
    attached = upload(client)
    another = save(client, {**payload, "image_ids": [attached.data["id"]]})
    if invalid == "deleted":
        assert client.delete(another["Location"], HTTP_IF_MATCH=another["ETag"]).status_code == 204
    ids = {
        "foreign": [foreign.data["id"]],
        "missing": [str(uuid4())],
        "attached": [attached.data["id"]],
        "deleted": [attached.data["id"]],
        "duplicate": [str(image.pk)] * 2,
        "limit": [str(uuid4()) for _ in range(11)],
    }[invalid]
    copy = Mock(side_effect=AssertionError("Invalid references must not reach storage"))
    monkeypatch.setattr(copy_storage, "copy", copy)
    response = copy_request(client, saved, {"image_ids": ids})
    assert response.status_code == status, response.data
    assert client.get(saved["Location"]).data == saved.data
    with owner_transaction(owner):
        assert Meal.objects.count() == 2
        assert not ImageCopyReservation.objects.exists()
    copy.assert_not_called()


def test_copy_authentication_ownership_and_revision_preconditions(
    source, copy_storage, monkeypatch
):
    client, owner, saved, _, _, _ = source
    foreign, _ = account("other")
    copy = Mock(side_effect=AssertionError("Rejected copy must not reach storage"))
    monkeypatch.setattr(copy_storage, "copy", copy)
    assert copy_request(APIClient(), saved).status_code == 401
    assert copy_request(foreign, saved).status_code == 404
    missing_meal = deepcopy(saved)
    missing_meal.data = {**saved.data, "id": str(uuid4())}
    assert copy_request(client, missing_meal).status_code == 404
    assert copy_request(client, saved, revision='"2"').status_code == 412
    missing = client.post(
        saved["Location"] + "/copy",
        {"name": "Copy"},
        format="json",
        HTTP_IDEMPOTENCY_KEY=str(uuid4()),
    )
    assert missing.status_code == 428
    with owner_transaction(owner):
        assert Meal.objects.count() == 1
        assert not ImageCopyReservation.objects.exists()
    copy.assert_not_called()


@pytest.mark.parametrize(
    "failure", ["storage", "database", "source_edit", "source_delete", "expiry"]
)
def test_failed_copy_is_atomic_and_cleans_only_destinations(
    source, objects, copy_storage, monkeypatch, failure
):
    client, owner, saved, image, _, _ = source
    original = copy_storage.copy
    source_after = saved

    def intervene(self, *args):
        nonlocal source_after
        original(self, *args)
        if failure == "storage":
            raise StorageUnavailable()
        if failure == "source_edit":
            source_after = patch(client, saved, {"notes": "Changed during storage copy"})
        if failure == "source_delete":
            assert client.delete(saved["Location"], HTTP_IF_MATCH=saved["ETag"]).status_code == 204
        if failure == "expiry":
            with owner_transaction(owner):
                ImageCopyReservation.objects.update(
                    expires_at=timezone.now() - timedelta(seconds=1)
                )

    monkeypatch.setattr(copy_storage, "copy", intervene)
    if failure == "database":
        monkeypatch.setattr(
            "meals.copying.append_revision", Mock(side_effect=RuntimeError("DB failure"))
        )
        with pytest.raises(RuntimeError, match="DB failure"):
            copy_request(client, saved)
    else:
        response = copy_request(client, saved)
        assert (
            response.status_code
            == {"storage": 503, "source_edit": 412, "source_delete": 404, "expiry": 409}[failure]
        ), response.data
    with owner_transaction(owner):
        assert Meal.objects.count() == 1
        assert Image.objects.count() == 1
        assert ImageAnalysisResult.objects.count() == 1
        reservation = ImageCopyReservation.objects.get()
        assert reservation.abandoned
        assert image.storage_key not in reservation.storage_keys
        assert all(key not in objects for key in reservation.storage_keys)
    if failure == "source_delete":
        assert objects == {}
    else:
        assert objects == {image.storage_key: image_bytes()}
        assert client.get(saved["Location"]).data == source_after.data


def test_partial_copy_and_failed_cleanup_remain_durable_until_owner_retry(
    source, objects, copy_storage, monkeypatch
):
    client, owner, saved, image, _, _ = source
    second = upload(client, image_bytes(color="blue"))
    saved = patch(client, saved, {"image_ids": [str(image.pk), second.data["id"]]})
    originals = dict(objects)
    copy, delete = copy_storage.copy, copy_storage.delete
    calls = []

    def fail_second(self, source_key, destination, content_type):
        calls.append(destination)
        if len(calls) == 2:
            raise StorageUnavailable()
        copy(self, source_key, destination, content_type)

    monkeypatch.setattr(copy_storage, "copy", fail_second)
    monkeypatch.setattr(copy_storage, "delete", Mock(side_effect=StorageUnavailable()))
    assert copy_request(client, saved).status_code == 503
    with owner_transaction(owner):
        pending = ImageCopyReservation.objects.get()
        assert pending.abandoned
        assert set(calls) == set(pending.storage_keys)
        assert Meal.objects.count() == 1
    assert len(objects) == 3
    monkeypatch.setattr(copy_storage, "delete", delete)
    call_command("purge_image_deletions", owner=owner.public_id)
    assert objects == originals
    # A delayed write after the first cleanup is erased on a subsequent retry.
    objects[calls[0]] = image_bytes()
    call_command("purge_image_deletions", owner=owner.public_id)
    assert objects == originals
    assert client.get(f"/api/v1/meals/{saved.data['id']}").data == saved.data


def test_cleanup_after_process_death_erases_only_expired_owner_destinations(source, objects):
    client, owner, saved, image, _, _ = source
    _, other = account("other")
    now = timezone.now()
    expired, active, foreign = [f"images/{uuid4()}/{uuid4()}" for _ in range(3)]
    for key in (expired, active, foreign):
        objects[key] = image_bytes()
    with owner_transaction(owner):
        ImageCopyReservation.objects.create(
            owner=owner, storage_keys=[expired], expires_at=now - timedelta(seconds=1)
        )
        ImageCopyReservation.objects.create(
            owner=owner, storage_keys=[active], expires_at=now + timedelta(minutes=10)
        )
    with owner_transaction(other):
        ImageCopyReservation.objects.create(
            owner=other, storage_keys=[foreign], expires_at=now - timedelta(seconds=1)
        )
    call_command("purge_image_deletions", owner=owner.public_id)
    assert set(objects) == {image.storage_key, active, foreign}
    with owner_transaction(owner):
        assert ImageCopyReservation.objects.get(storage_keys=[expired]).abandoned
        assert not ImageCopyReservation.objects.get(storage_keys=[active]).abandoned
    with owner_transaction(other):
        assert not ImageCopyReservation.objects.get().abandoned
    assert client.get(saved["Location"]).data == saved.data


@pytest.mark.concurrency
def test_concurrent_same_key_copies_converge_and_erase_losing_destinations(
    source, objects, copy_storage, monkeypatch
):
    client, owner, saved, _, _, _ = source
    barrier = Barrier(2, timeout=15)
    copy = copy_storage.copy

    def together(self, *args):
        copy(self, *args)
        barrier.wait()

    monkeypatch.setattr(copy_storage, "copy", together)
    key = str(uuid4())

    def send(_):
        thread_client = APIClient()
        thread_client.credentials(**client._credentials)
        try:
            return copy_request(thread_client, saved, key=key)
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = list(pool.map(send, range(2)))
    assert first.status_code == second.status_code == 201
    assert first.data == second.data
    assert len(objects) == 2
    with owner_transaction(owner):
        assert (
            Meal.objects.count()
            == Image.objects.count()
            == ImageAnalysisResult.objects.count()
            == 2
        )
        assert AnalysisJob.objects.count() == 1
        abandoned = ImageCopyReservation.objects.get()
        assert abandoned.abandoned
        assert all(key not in objects for key in abandoned.storage_keys)


def test_new_tables_enforce_owner_rls_and_result_meal_image_consistency(source):
    client, owner, saved, image, payload, _ = source
    other, foreign_owner = account("other")
    foreign_meal = save(other, meal_request(custom(other)))
    another = save(client, {**payload, "image_ids": []})
    with owner_transaction(owner):
        ImageCopyReservation.objects.create(owner=owner, storage_keys=[], expires_at=timezone.now())
        for meal_id in (foreign_meal.data["id"], another.data["id"]):
            with pytest.raises(IntegrityError), transaction.atomic():
                ImageAnalysisResult.objects.create(
                    owner=owner,
                    meal_id=meal_id,
                    image=image,
                    image_sha256=image.sha256,
                    backend="qa",
                    payload={},
                )
                with connection.cursor() as cursor:
                    cursor.execute("SET CONSTRAINTS ALL IMMEDIATE")
        assert ImageAnalysisResult.objects.count() == ImageCopyReservation.objects.count() == 1
    assert ImageAnalysisResult.objects.count() == ImageCopyReservation.objects.count() == 0
    with owner_transaction(foreign_owner):
        assert ImageAnalysisResult.objects.count() == ImageCopyReservation.objects.count() == 0
    assert other.get(saved["Location"]).status_code == 404


@pytest.mark.parametrize(
    "change", ["replace", "remove", "delete", "checksum", "foreign", "unattached", "missing"]
)
def test_stale_results_are_discarded_without_touching_ingredients(source, change):
    client, owner, saved, image, _, _ = source
    before = saved
    result_owner, identifier, checksum = owner, image.pk, image.sha256
    if change == "replace":
        replacement = upload(client, image_bytes(color="blue"))
        before = patch(client, saved, {"image_ids": [replacement.data["id"]]})
    elif change == "remove":
        before = patch(client, saved, {"image_ids": []})
    elif change == "delete":
        assert client.delete(saved["Location"], HTTP_IF_MATCH=saved["ETag"]).status_code == 204
    elif change == "checksum":
        checksum = "0" * 64
    elif change == "foreign":
        _, result_owner = account("other")
    elif change == "unattached":
        identifier = upload(client).data["id"]
    elif change == "missing":
        identifier = uuid4()
    assert (
        store_result(
            result_owner,
            identifier,
            checksum,
            AnalysisResult("late", {"foods": ["Must not apply"]}),
        )
        is None
    )
    with owner_transaction(owner):
        assert ImageAnalysisResult.objects.count() == 1
    if change != "delete":
        assert client.get(saved["Location"]).data == before.data


def test_result_for_updated_image_is_current_and_cannot_overwrite_manual_ingredients(source):
    client, owner, saved, _, payload, _ = source
    replacement = upload(client, image_bytes(color="blue"))
    edited = patch(
        client,
        saved,
        {
            "image_ids": [replacement.data["id"]],
            "ingredients": [{**payload["ingredients"][0], "cooking_note": "Keep my edit"}],
        },
    )
    with owner_transaction(owner):
        image = Image.objects.get(pk=replacement.data["id"])
    result = store_result(
        owner, image.pk, image.sha256, AnalysisResult("updated", {"foods": ["blue"]})
    )
    assert result is not None
    latest = client.get(saved["Location"]).data
    assert latest["ingredients"] == edited.data["ingredients"]
    assert latest["nutrition"] == edited.data["nutrition"]
    assert latest["image_analysis_results"][-1]["image_id"] == replacement.data["id"]
    assert latest["image_analysis_results"][-1]["status"] == "current"
    assert latest["image_analysis_results"][0]["status"] == "outdated"
    with owner_transaction(owner):
        assert MealRevision.objects.filter(meal_id=saved.data["id"]).count() == 2


@pytest.mark.concurrency
@pytest.mark.parametrize("operation", ["replace", "remove"])
def test_result_racing_an_attachment_edit_never_remains_current_for_the_old_image(
    source, operation
):
    client, owner, saved, image, _, _ = source
    candidate = upload(client, image_bytes(color="blue"))
    ids = [candidate.data["id"]] if operation == "replace" else []
    barrier = Barrier(2, timeout=15)

    def run(action):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SET statement_timeout = '15s'")
                cursor.execute("SET lock_timeout = '10s'")
            barrier.wait()
            if action == "result":
                return store_result(owner, image.pk, image.sha256, AnalysisResult("racing", {}))
            thread_client = APIClient()
            thread_client.credentials(**client._credentials)
            return thread_client.patch(
                saved["Location"],
                {"image_ids": ids},
                format="json",
                HTTP_IF_MATCH=saved["ETag"],
            )
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as pool:
        stored, edited = list(pool.map(run, ("result", "edit")))
    assert edited.status_code == 200, edited.data
    latest = client.get(saved["Location"]).data
    assert latest["image_ids"] == ids
    assert_frozen_snapshots_preserved(saved.data, latest)
    assert len(latest["image_analysis_results"]) == (1 if stored is None else 2)
    assert all(result["status"] == "outdated" for result in latest["image_analysis_results"])
    with owner_transaction(owner):
        assert Image.objects.get(pk=image.pk).deleted_at is not None


@pytest.mark.parametrize("operation", ["replace", "remove"])
def test_api_rejects_attachment_changes_while_image_is_processing(source, objects, operation):
    """Original-ticket acceptance: UI blocking alone cannot protect an active image.

    Processing is the existing persisted image state; no hypothetical API is mocked.
    """
    client, owner, saved, image, _, _ = source
    candidate = upload(client, image_bytes(color="blue"))
    with owner_transaction(owner):
        Image.objects.filter(pk=image.pk).update(status=Image.Status.PROCESSING)
    stored = dict(objects)
    ids = [candidate.data["id"]] if operation == "replace" else []
    response = client.patch(
        saved["Location"],
        {"image_ids": ids},
        format="json",
        HTTP_IF_MATCH=saved["ETag"],
    )
    assert response.status_code == 409, response.data
    assert response.data["error"]["code"] == "ANALYSIS_IN_PROGRESS"
    assert client.get(saved["Location"]).data == saved.data
    assert client.get(f"/api/v1/images/{image.pk}/content").status_code == 200
    with owner_transaction(owner):
        assert Image.objects.get(pk=candidate.data["id"]).meal_id is None
        assert Image.objects.get(pk=image.pk).deleted_at is None
        assert MealRevision.objects.filter(meal_id=saved.data["id"]).count() == 1
        assert MealAuditEvent.objects.filter(meal_id=saved.data["id"]).count() == 1
        assert AnalysisJob.objects.filter(image=image).exists()
        assert not ImageDeletionJob.objects.exists()
    assert objects == stored


@pytest.mark.parametrize("operation", ["replace", "remove"])
def test_failed_image_state_allows_attachment_edits(source, operation):
    client, owner, saved, image, _, _ = source
    candidate = upload(client, image_bytes(color="blue"))
    with owner_transaction(owner):
        Image.objects.filter(pk=image.pk).update(status=Image.Status.FAILED)
    ids = [candidate.data["id"]] if operation == "replace" else []
    response = patch(client, saved, {"image_ids": ids})
    assert response.data["image_ids"] == ids
    assert_frozen_snapshots_preserved(saved.data, response.data)


def test_meal_delete_cannot_bypass_processing_guard_or_leave_partial_deletion(
    source, objects, copy_storage, monkeypatch
):
    client, owner, saved, image, _, _ = source
    with owner_transaction(owner):
        Image.objects.filter(pk=image.pk).update(status=Image.Status.PROCESSING)
    stored = dict(objects)
    delete = Mock(side_effect=AssertionError("Rejected deletion must not reach storage"))
    monkeypatch.setattr(copy_storage, "delete", delete)
    response = client.delete(saved["Location"], HTTP_IF_MATCH=saved["ETag"])
    assert response.status_code == 409, response.data
    assert response.data["error"]["code"] == "ANALYSIS_IN_PROGRESS"
    assert client.get(saved["Location"]).data == saved.data
    content = client.get(f"/api/v1/images/{image.pk}/content")
    assert content.status_code == 200
    assert b"".join(content.streaming_content) == image_bytes()
    with owner_transaction(owner):
        assert Meal.objects.get(pk=saved.data["id"]).deleted_at is None
        assert Image.objects.get(pk=image.pk).deleted_at is None
        assert Image.objects.get(pk=image.pk).purged_at is None
        assert MealRevision.objects.filter(meal_id=saved.data["id"]).count() == 1
        assert MealAuditEvent.objects.filter(meal_id=saved.data["id"]).count() == 1
        assert AnalysisJob.objects.filter(image=image).exists()
        assert not ImageDeletionJob.objects.exists()
    assert objects == stored
    delete.assert_not_called()


@pytest.mark.parametrize("explicit_images", [False, True])
def test_processing_guard_preserves_independent_ingredient_and_metadata_edits(
    source, explicit_images
):
    client, owner, saved, image, payload, _ = source
    with owner_transaction(owner):
        Image.objects.filter(pk=image.pk).update(status=Image.Status.PROCESSING)
    changes = {
        "notes": "Keep the photo and change my portion",
        "ingredients": [
            {
                **payload["ingredients"][0],
                "portion": {"kind": "measured", "quantity": "175", "unit": "g"},
            }
        ],
    }
    if explicit_images:
        changes["image_ids"] = [str(image.pk)]
    edited = patch(client, saved, changes)
    assert edited.data["revision"] == 2
    assert edited.data["notes"] == changes["notes"]
    assert edited.data["ingredients"][0]["portion"]["grams"] == "175"
    assert edited.data["image_ids"] == [str(image.pk)]
    assert edited.data["image_analysis_results"] == saved.data["image_analysis_results"]
    with owner_transaction(owner):
        retained = Image.objects.get(pk=image.pk)
        assert retained.status == Image.Status.PROCESSING
        assert retained.deleted_at is None
        assert AnalysisJob.objects.filter(image=image).exists()
        assert not ImageDeletionJob.objects.exists()


def test_processing_one_image_does_not_block_removing_a_different_image(source):
    client, owner, saved, image, _, _ = source
    other = upload(client, image_bytes(color="blue"))
    both = patch(client, saved, {"image_ids": [str(image.pk), other.data["id"]]})
    with owner_transaction(owner):
        Image.objects.filter(pk=image.pk).update(status=Image.Status.PROCESSING)
    removed = client.patch(
        saved["Location"],
        {"image_ids": [str(image.pk)]},
        format="json",
        HTTP_IF_MATCH=both["ETag"],
    )
    assert removed.status_code == 200, removed.data
    assert removed.data["image_ids"] == [str(image.pk)]
    assert_frozen_snapshots_preserved(both.data, removed.data)
    assert client.get(f"/api/v1/images/{image.pk}").status_code == 200
    assert client.get(other["Location"]).status_code == 404
    with owner_transaction(owner):
        assert Image.objects.get(pk=image.pk).deleted_at is None
        assert Image.objects.get(pk=other.data["id"]).deleted_at is not None
        assert ImageDeletionJob.objects.get().image_id == Image.objects.get(pk=other.data["id"]).pk


@pytest.mark.parametrize("processing_first", [False, True])
def test_removing_multiple_images_rolls_back_every_attachment_when_one_is_processing(
    source, objects, processing_first
):
    client, owner, saved, image, _, _ = source
    other = upload(client, image_bytes(color="blue"))
    candidate = upload(client, image_bytes(color="green"))
    ids = [str(image.pk), other.data["id"]]
    if not processing_first:
        ids.reverse()
    both = patch(client, saved, {"image_ids": ids})
    with owner_transaction(owner):
        Image.objects.filter(pk=image.pk).update(status=Image.Status.PROCESSING)
    stored = dict(objects)
    response = client.patch(
        saved["Location"],
        {"image_ids": [candidate.data["id"]]},
        format="json",
        HTTP_IF_MATCH=both["ETag"],
    )
    assert response.status_code == 409, response.data
    assert response.data["error"]["code"] == "ANALYSIS_IN_PROGRESS"
    assert client.get(saved["Location"]).data == both.data
    with owner_transaction(owner):
        assert not Image.objects.filter(pk__in=ids, deleted_at__isnull=False).exists()
        assert Image.objects.get(pk=candidate.data["id"]).meal_id is None
        assert MealRevision.objects.filter(meal_id=saved.data["id"]).count() == 2
        assert AnalysisJob.objects.count() == 3
        assert not ImageDeletionJob.objects.exists()
    assert objects == stored


@pytest.mark.parametrize("terminal_state", [Image.Status.FAILED, Image.Status.ANALYZED])
def test_attachment_edit_can_retry_same_revision_after_processing_state_is_cleared(
    source, terminal_state
):
    """Exercise the guard's release condition, not an unimplemented executor transition."""
    client, owner, saved, image, _, _ = source
    with owner_transaction(owner):
        Image.objects.filter(pk=image.pk).update(status=Image.Status.PROCESSING)
    rejected = client.patch(
        saved["Location"], {"image_ids": []}, format="json", HTTP_IF_MATCH=saved["ETag"]
    )
    assert rejected.status_code == 409, rejected.data
    with owner_transaction(owner):
        Image.objects.filter(pk=image.pk).update(status=terminal_state)
    edited = patch(client, saved, {"image_ids": []})
    assert edited.data["revision"] == 2
    assert edited.data["image_ids"] == []
    assert_frozen_snapshots_preserved(saved.data, edited.data)
    assert client.get(f"/api/v1/images/{image.pk}").status_code == 404


def test_tombstoned_historical_processing_image_does_not_block_meal_deletion(source, objects):
    client, owner, saved, image, _, _ = source
    removed = patch(client, saved, {"image_ids": []})
    with owner_transaction(owner):
        Image.objects.filter(pk=image.pk).update(status=Image.Status.PROCESSING)
    response = client.delete(saved["Location"], HTTP_IF_MATCH=removed["ETag"])
    assert response.status_code == 204
    assert client.get(saved["Location"]).status_code == 404
    assert objects == {}
    with owner_transaction(owner):
        assert Image.objects.get(pk=image.pk).purged_at is not None
        assert not ImageDeletionJob.objects.exists()


def test_copy_of_processing_source_is_independent_and_does_not_start_analysis(
    source, objects, monkeypatch
):
    client, owner, saved, image, _, _ = source
    with owner_transaction(owner):
        Image.objects.filter(pk=image.pk).update(status=Image.Status.PROCESSING)
    analyze = Mock(side_effect=AssertionError("Copy must not start analysis"))
    enqueue = Mock(side_effect=AssertionError("Copy must not enqueue analysis"))
    monkeypatch.setattr("images.analysis.analyze", analyze)
    monkeypatch.setattr(AnalysisJob.objects, "create", enqueue)
    duplicate = copied(client, saved)
    assert_frozen_snapshots_preserved(saved.data, duplicate.data)
    with owner_transaction(owner):
        new_image = Image.objects.get(pk=duplicate.data["image_ids"][0])
        assert new_image.status == Image.Status.UPLOADED
        assert new_image.storage_key != image.storage_key
        assert objects[new_image.storage_key] == objects[image.storage_key]
        assert AnalysisJob.objects.count() == 1
        assert not AnalysisJob.objects.filter(image=new_image).exists()
    assert client.delete(duplicate["Location"], HTTP_IF_MATCH=duplicate["ETag"]).status_code == 204
    assert client.get(saved["Location"]).data == saved.data
    assert objects == {image.storage_key: image_bytes()}
    with owner_transaction(owner):
        retained = Image.objects.get(pk=image.pk)
        assert retained.status == Image.Status.PROCESSING
        assert retained.deleted_at is None
    analyze.assert_not_called()
    enqueue.assert_not_called()
