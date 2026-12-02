from unittest.mock import Mock
from uuid import uuid4

import pytest
from django.core.management import call_command
from django.db import IntegrityError, connection, transaction

from images.models import AnalysisJob, Image, ImageDeletionJob
from images.services import owner_transaction
from images.storage import StorageUnavailable
from meals.models import Meal, MealRevision
from tests.helpers import account, custom, meal_request, race_requests, save
from tests.test_images import image_bytes, upload
from tests.test_images import objects as objects

pytestmark = [
    pytest.mark.django_db(transaction=True),
    pytest.mark.usefixtures("meal_reference_data"),
]


def test_meal_attachment_requires_a_live_owned_image(objects):
    owner, profile = account("owner")
    other, _ = account("other")
    foreign = upload(other)
    request = meal_request(custom(owner))
    for identifier in (foreign.data["id"], str(uuid4())):
        response = owner.post(
            "/api/v1/meals",
            {**request, "image_ids": [identifier]},
            format="json",
            HTTP_IDEMPOTENCY_KEY=str(uuid4()),
        )
        assert response.status_code == 404
    with owner_transaction(profile):
        assert not Meal.objects.exists()
    assert len(objects) == 1


def test_attachment_belongs_to_one_meal_and_meal_replay_is_idempotent(objects):
    owner, profile = account()
    image = upload(owner)
    request = {**meal_request(custom(owner)), "image_ids": [image.data["id"]]}
    first = save(owner, request, key="with-photo")
    replay = save(owner, request, key="with-photo")
    assert first.data == replay.data
    conflict = owner.post(
        "/api/v1/meals", request, format="json", HTTP_IDEMPOTENCY_KEY="other-meal"
    )
    assert conflict.status_code == 409
    assert conflict.data["error"]["code"] == "IMAGE_ALREADY_ATTACHED"
    with owner_transaction(profile):
        assert Meal.objects.count() == 1
        assert str(Image.objects.get().meal_id) == first.data["id"]
        assert AnalysisJob.objects.count() == 1


def test_revisions_preserve_image_order_and_deletion_erases_historical_attachments(objects):
    owner, profile = account()
    first, second = upload(owner), upload(owner, image_bytes(color="blue"))
    request = {**meal_request(custom(owner)), "image_ids": [second.data["id"], first.data["id"]]}
    created = save(owner, request)
    edited = owner.patch(
        created["Location"],
        {"image_ids": [first.data["id"]]},
        format="json",
        HTTP_IF_MATCH=created["ETag"],
    )
    assert edited.status_code == 200, edited.data
    assert edited.data["image_ids"] == [first.data["id"]]
    assert (
        owner.get(f"{created['Location']}/revisions/1").data["meal"]["image_ids"]
        == request["image_ids"]
    )
    assert owner.get("/api/v1/meals").data["items"][0]["image_ids"] == [first.data["id"]]
    assert owner.delete(created["Location"], HTTP_IF_MATCH=edited["ETag"]).status_code == 204
    for uploaded in (first, second):
        assert owner.get(uploaded["Location"]).status_code == 404
    assert not objects
    with owner_transaction(profile):
        assert Image.objects.filter(purged_at__isnull=False).count() == 2
        assert not AnalysisJob.objects.exists()
        assert not ImageDeletionJob.objects.exists()


@pytest.mark.parametrize("retry", ["delete", "command"])
def test_partial_storage_failure_hides_images_and_retains_retryable_erasure_jobs(
    objects, monkeypatch, retry
):
    from images.services import ImageStorage

    owner, profile = account()
    upload_id = str(uuid4())
    one = upload(owner, key=upload_id)
    two = upload(owner, image_bytes(color="blue"))
    unrelated = upload(owner, image_bytes(color="green"))
    request = meal_request(custom(owner))
    created = save(owner, {**request, "image_ids": [one.data["id"], two.data["id"]]})
    other = save(owner, {**request, "image_ids": [unrelated.data["id"]]})
    original_delete = ImageStorage.delete
    calls = 0

    def flaky_delete(self, key):
        nonlocal calls
        assert not connection.in_atomic_block
        calls += 1
        if calls == 2:
            raise StorageUnavailable()
        original_delete(self, key)

    monkeypatch.setattr(ImageStorage, "delete", flaky_delete)
    failed = owner.delete(created["Location"], HTTP_IF_MATCH=created["ETag"])
    assert failed.status_code == 503, failed.data
    assert owner.get(created["Location"]).status_code == 404
    for uploaded in (one, two):
        assert owner.get(uploaded["Location"]).status_code == 404
        assert owner.get(f"{uploaded['Location']}/content").status_code == 404
    assert owner.get(other["Location"]).status_code == 200
    assert owner.get(unrelated["Location"]).status_code == 200
    assert len(objects) == 2
    with owner_transaction(profile):
        assert ImageDeletionJob.objects.count() == 1
        assert MealRevision.objects.filter(meal_id=created.data["id"]).count() == 2
    assert ImageDeletionJob.objects.count() == 0  # RLS: no owner context.
    if retry == "command":
        call_command("purge_image_deletions", owner=profile.public_id)
    assert owner.delete(created["Location"], HTTP_IF_MATCH=created["ETag"]).status_code == 204
    assert owner.delete(created["Location"]).status_code == 204
    assert len(objects) == 1
    assert upload(owner, key=upload_id).status_code == 409
    with owner_transaction(profile):
        assert not ImageDeletionJob.objects.exists()
        assert MealRevision.objects.filter(meal_id=created.data["id"]).count() == 2


def test_stale_revision_or_foreign_meal_deletion_does_not_touch_storage(objects, monkeypatch):
    from images.services import ImageStorage

    owner, _ = account("owner")
    other, _ = account("other")
    image = upload(owner)
    created = save(owner, {**meal_request(custom(owner)), "image_ids": [image.data["id"]]})

    def forbidden(*args):
        pytest.fail("Unauthorized or stale deletion must not reach object storage")

    monkeypatch.setattr(ImageStorage, "delete", forbidden)
    assert other.delete(created["Location"], HTTP_IF_MATCH=created["ETag"]).status_code == 404
    assert owner.delete(created["Location"], HTTP_IF_MATCH='"9"').status_code == 412
    assert owner.get(image["Location"]).status_code == 200
    assert len(objects) == 1


def test_concurrent_meals_cannot_claim_the_same_image(objects):
    owner, profile = account()
    image = upload(owner)
    request = {**meal_request(custom(owner)), "image_ids": [image.data["id"]]}
    access = owner._credentials["HTTP_AUTHORIZATION"].split()[1]
    responses = race_requests(
        access,
        [
            ("post", "/api/v1/meals", request, {"HTTP_IDEMPOTENCY_KEY": key})
            for key in ("one", "two")
        ],
    )
    assert sorted(response.status_code for response in responses) == [201, 409]
    with owner_transaction(profile):
        assert Meal.objects.count() == 1
    assert len(objects) == 1


def test_database_rejects_cross_owner_meal_image_association(objects):
    owner, profile = account("owner")
    other, _ = account("other")
    image = upload(owner)
    foreign_meal = save(other, meal_request(custom(other)))
    with owner_transaction(profile):
        with pytest.raises(IntegrityError), transaction.atomic():
            Image.objects.filter(pk=image.data["id"]).update(meal_id=foreign_meal.data["id"])
            with connection.cursor() as cursor:
                cursor.execute("SET CONSTRAINTS images_owner_meal_fk IMMEDIATE")


def test_meal_lists_keep_ordered_images_with_their_meal_and_owner(objects):
    owner, _ = account("owner")
    other, _ = account("other")
    photos = [upload(owner) for _ in range(3)]
    foreign_photo = upload(other)
    payload = meal_request(custom(owner))
    first = save(owner, {**payload, "image_ids": [p.data["id"] for p in photos[:2]][::-1]})
    second = save(owner, {**payload, "name": "Another meal", "image_ids": [photos[2].data["id"]]})
    foreign = save(other, {**meal_request(custom(other)), "image_ids": [foreign_photo.data["id"]]})
    response = owner.get("/api/v1/meals")
    assert response.status_code == 200
    assert response["Cache-Control"] == "private, no-store"
    assert {meal["id"]: meal["image_ids"] for meal in response.data["items"]} == {
        first.data["id"]: [photos[1].data["id"], photos[0].data["id"]],
        second.data["id"]: [photos[2].data["id"]],
    }
    assert foreign.data["image_ids"] == [foreign_photo.data["id"]]
    assert other.get("/api/v1/meals").data["items"] == [foreign.data]
    assert other.get(first["Location"]).status_code == 404
    assert owner.delete(first["Location"], HTTP_IF_MATCH=first["ETag"]).status_code == 204
    assert owner.get("/api/v1/meals").data["items"] == [second.data]
    assert other.get("/api/v1/meals").data["items"] == [foreign.data]
    assert len(objects) == 2


@pytest.mark.parametrize(
    ("invalid", "status"),
    [("missing", 404), ("foreign", 404), ("attached", 409), ("duplicate", 422), ("limit", 422)],
)
def test_rejected_attachment_edit_leaves_revision_and_unclaimed_images_unchanged(
    objects, invalid, status
):
    owner, profile = account("owner")
    other, _ = account("other")
    old, candidate = upload(owner), upload(owner)
    foreign = upload(other)
    payload = meal_request(custom(owner))
    created = save(owner, {**payload, "image_ids": [old.data["id"]]})
    identifier = {
        "missing": str(uuid4()),
        "foreign": foreign.data["id"],
        "attached": old.data["id"],
    }
    target = save(owner, payload) if invalid == "attached" else created
    ids = [candidate.data["id"], identifier.get(invalid, candidate.data["id"])]
    if invalid == "limit":
        ids = [candidate.data["id"], *[str(uuid4()) for _ in range(10)]]
    response = owner.patch(
        target["Location"], {"image_ids": ids}, format="json", HTTP_IF_MATCH=target["ETag"]
    )
    assert response.status_code == status, response.data
    assert owner.get(target["Location"]).data == target.data
    with owner_transaction(profile):
        assert Image.objects.get(pk=candidate.data["id"]).meal_id is None
        assert str(Image.objects.get(pk=old.data["id"]).meal_id) == created.data["id"]
        assert MealRevision.objects.filter(meal_id=target.data["id"]).count() == 1
        assert not ImageDeletionJob.objects.exists()
    assert len(objects) == 3


def test_ten_attachments_are_accepted_and_omitted_patch_preserves_them(objects):
    owner, _ = account()
    identifiers = [upload(owner).data["id"] for _ in range(10)]
    created = save(owner, {**meal_request(custom(owner)), "image_ids": identifiers})
    assert created.data["image_ids"] == identifiers
    edited = owner.patch(
        created["Location"],
        {"notes": "Keep all photos"},
        format="json",
        HTTP_IF_MATCH=created["ETag"],
    )
    assert edited.status_code == 200, edited.data
    assert edited.data["image_ids"] == identifiers
    assert owner.delete(created["Location"], HTTP_IF_MATCH=edited["ETag"]).status_code == 204
    assert not objects


def test_deletion_enqueue_failure_rolls_back_access_revocation_and_never_touches_storage(
    objects, monkeypatch
):
    from images.services import ImageStorage

    owner, profile = account()
    photo = upload(owner)
    created = save(owner, {**meal_request(custom(owner)), "image_ids": [photo.data["id"]]})
    delete = Mock(side_effect=AssertionError("Uncommitted deletion must not reach storage"))
    monkeypatch.setattr(ImageStorage, "delete", delete)
    monkeypatch.setattr(
        "images.services.meals.ImageDeletionJob.objects.get_or_create",
        Mock(side_effect=RuntimeError("Queue unavailable")),
    )
    with pytest.raises(RuntimeError, match="Queue unavailable"):
        owner.delete(created["Location"], HTTP_IF_MATCH=created["ETag"])
    assert owner.get(created["Location"]).data == created.data
    assert owner.get(photo["Location"]).status_code == 200
    with owner_transaction(profile):
        assert Image.objects.get().deleted_at is None
        assert MealRevision.objects.count() == AnalysisJob.objects.count() == 1
        assert not ImageDeletionJob.objects.exists()
    delete.assert_not_called()
    assert len(objects) == 1


def test_access_revocation_and_cleanup_job_are_committed_before_storage_delete(
    objects, monkeypatch
):
    from images.services import ImageStorage

    owner, profile = account()
    photo = upload(owner)
    created = save(owner, {**meal_request(custom(owner)), "image_ids": [photo.data["id"]]})
    original = ImageStorage.delete
    checked = []

    def check_before_erasure(self, key):
        assert not connection.in_atomic_block
        assert key in objects
        assert owner.get(created["Location"]).status_code == 404
        assert owner.get(photo["Location"]).status_code == 404
        assert owner.get(f"{photo['Location']}/content").status_code == 404
        assert owner.get(f"{created['Location']}/revisions/1").status_code == 404
        with owner_transaction(profile):
            assert Meal.objects.get().deleted_at is not None
            assert Image.objects.get().deleted_at is not None
            assert ImageDeletionJob.objects.count() == 1
            assert not AnalysisJob.objects.exists()
        checked.append(key)
        original(self, key)

    monkeypatch.setattr(ImageStorage, "delete", check_before_erasure)
    assert owner.delete(created["Location"], HTTP_IF_MATCH=created["ETag"]).status_code == 204
    assert len(checked) == 1
    assert not objects


@pytest.mark.concurrency
def test_edit_racing_meal_deletion_cannot_attach_an_image_to_a_deleted_meal(objects):
    owner, profile = account()
    old, candidate = upload(owner), upload(owner)
    created = save(owner, {**meal_request(custom(owner)), "image_ids": [old.data["id"]]})
    access = owner._credentials["HTTP_AUTHORIZATION"].split()[1]
    edited, deleted = race_requests(
        access,
        [
            (
                "patch",
                created["Location"],
                {"image_ids": [candidate.data["id"]]},
                {"HTTP_IF_MATCH": created["ETag"]},
            ),
            ("delete", created["Location"], None, {"HTTP_IF_MATCH": created["ETag"]}),
        ],
    )
    assert (edited.status_code, deleted.status_code) in {(200, 412), (404, 204)}
    with owner_transaction(profile):
        if deleted.status_code == 204:
            assert not ImageDeletionJob.objects.exists()
            assert Image.objects.get(pk=candidate.data["id"]).meal_id is None
            assert Image.objects.get(pk=old.data["id"]).purged_at is not None
            assert len(objects) == 1
        else:
            assert Meal.objects.get().deleted_at is None
            assert str(Image.objects.get(pk=candidate.data["id"]).meal_id) == created.data["id"]
            assert list(ImageDeletionJob.objects.values_list("image_id", flat=True)) == [
                Image.objects.get(pk=old.data["id"]).pk
            ]
            assert Image.objects.get(pk=old.data["id"]).deleted_at is not None
            assert Image.objects.get(pk=old.data["id"]).purged_at is None
            assert not AnalysisJob.objects.filter(image_id=old.data["id"]).exists()
            assert len(objects) == 2
    assert owner.get(old["Location"]).status_code == 404
    assert owner.get(f"{old['Location']}/content").status_code == 404
    assert owner.get(candidate["Location"]).status_code == 200
    if edited.status_code == 200:
        assert owner.get(created["Location"]).data["image_ids"] == [candidate.data["id"]]
        call_command("purge_image_deletions", owner=profile.public_id)
        with owner_transaction(profile):
            assert not ImageDeletionJob.objects.exists()
            assert Image.objects.get(pk=old.data["id"]).purged_at is not None
            candidate_key = Image.objects.get(pk=candidate.data["id"]).storage_key
        assert objects == {candidate_key: image_bytes()}
