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
