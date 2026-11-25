from copy import deepcopy
from uuid import uuid4

import pytest

from meals.models import Meal, MealAuditEvent, MealIdempotencyKey, MealIngredient, MealRevision
from tests.helpers import account, custom, meal_request, race_requests, save
from tests.test_images import image_bytes, upload
from tests.test_images import objects as objects

pytestmark = [
    pytest.mark.django_db(transaction=True),
    pytest.mark.integration,
    pytest.mark.usefixtures("meal_reference_data"),
]


class MealImageAttachmentUnavailable(AssertionError):
    """Only the known attachment rejection is an expected failure; setup errors are not."""


@pytest.mark.xfail(
    strict=True,
    raises=MealImageAttachmentUnavailable,
    reason="Meal writes reject image_ids; meal association and object cleanup are missing",
)
def test_meal_images_are_retrieved_with_their_meal_and_erased_when_it_is_deleted(objects):
    owner, _ = account("owner")
    other, _ = account("other")
    image = upload(owner)
    unrelated = upload(owner, image_bytes(color="blue"))
    assert image.status_code == unrelated.status_code == 201
    initial_keys = set(objects)
    payload = meal_request(custom(owner))
    payload["image_ids"] = [image.data["id"]]
    created = owner.post(
        "/api/v1/meals", payload, format="json", HTTP_IDEMPOTENCY_KEY="meal-with-photo"
    )
    if created.status_code == 422 and created.data["error"]["code"] == "VALIDATION_ERROR":
        raise MealImageAttachmentUnavailable(created.data)
    assert created.status_code == 201, created.data
    path = created["Location"]
    other_meal = save(
        owner, {**payload, "name": "Another meal", "image_ids": [unrelated.data["id"]]}
    )
    assert owner.get(path).data["image_ids"] == [image.data["id"]]
    assert other.get(path).status_code == 404
    assert other.get("/api/v1/meals").data["items"] == []
    assert other.delete(path, HTTP_IF_MATCH=created["ETag"]).status_code == 404
    assert set(objects) == initial_keys
    assert owner.delete(path, HTTP_IF_MATCH=created["ETag"]).status_code == 204
    assert owner.get(image["Location"]).status_code == 404
    assert owner.get(f"{image['Location']}/content").status_code == 404
    assert len(objects) == 1
    assert owner.get(other_meal["Location"]).data["image_ids"] == [unrelated.data["id"]]
    assert owner.get(unrelated["Location"]).status_code == 200
    content = owner.get(f"{unrelated['Location']}/content")
    assert b"".join(content.streaming_content) == image_bytes(color="blue")
    assert owner.delete(path, HTTP_IF_MATCH=created["ETag"]).status_code == 204
    assert len(objects) == 1


def test_user_cannot_change_another_accounts_meal_or_read_its_revision_history(
    profile_factory, login_client, tenant_context
):
    profile = profile_factory()
    owner, _ = login_client(profile)
    other, _ = login_client(profile_factory())
    created = save(owner, meal_request(custom(owner))).data
    path = f"/api/v1/meals/{created['id']}"

    rejected = (
        other.patch(path, {"name": "Forbidden change"}, format="json", HTTP_IF_MATCH='"1"'),
        other.delete(path, HTTP_IF_MATCH='"1"'),
        other.get(f"{path}/revisions"),
        other.get(f"{path}/revisions/1"),
    )

    assert [response.status_code for response in rejected] == [404, 404, 404, 404]
    assert other.get("/api/v1/meals").data["items"] == []
    assert owner.get(path).data == created
    with tenant_context(profile):
        assert MealRevision.objects.filter(meal_id=created["id"]).count() == 1
        assert MealAuditEvent.objects.filter(meal_id=created["id"]).count() == 1


def test_rejected_meal_save_leaves_no_partial_records_and_does_not_consume_its_key(
    profile_factory, login_client, tenant_context
):
    profile = profile_factory()
    owner, _ = login_client(profile)
    payload = meal_request(custom(owner))
    missing = {
        **payload["ingredients"][0],
        "entry_id": str(uuid4()),
        "source_record_id": str(uuid4()),
    }
    payload["ingredients"].append(missing)

    rejected = owner.post(
        "/api/v1/meals", payload, format="json", HTTP_IDEMPOTENCY_KEY="retry-after-rejection"
    )

    assert rejected.status_code == 404
    with tenant_context(profile):
        for model in (Meal, MealRevision, MealIngredient, MealAuditEvent, MealIdempotencyKey):
            assert model.objects.count() == 0, model.__name__
    payload["ingredients"][1]["source_record_id"] = payload["ingredients"][0]["source_record_id"]
    saved = save(owner, payload, "retry-after-rejection")
    assert len(saved.data["ingredients"]) == 2
    with tenant_context(profile):
        assert Meal.objects.count() == 1
        assert MealRevision.objects.count() == 1
        assert MealIngredient.objects.count() == 2
        assert MealAuditEvent.objects.count() == 1
        assert MealIdempotencyKey.objects.count() == 1


@pytest.mark.concurrency
def test_simultaneous_meal_retries_create_one_revision_and_one_audit_event(
    profile_factory, login_client, tenant_context
):
    profile = profile_factory()
    owner, tokens = login_client(profile)
    payload = meal_request(custom(owner))
    responses = race_requests(
        tokens["access"],
        [
            ("post", "/api/v1/meals", deepcopy(payload), {"HTTP_IDEMPOTENCY_KEY": "parallel-save"})
            for _ in range(2)
        ],
    )

    assert [response.status_code for response in responses] == [201, 201]
    assert responses[0].data == responses[1].data
    assert [response["ETag"] for response in responses] == ['"1"', '"1"']
    history = owner.get("/api/v1/meals")
    assert history.status_code == 200
    assert history.data["items"] == [responses[0].data]
    with tenant_context(profile):
        for model in (Meal, MealRevision, MealIngredient, MealAuditEvent, MealIdempotencyKey):
            assert model.objects.count() == 1, model.__name__


@pytest.mark.concurrency
def test_simultaneous_different_meals_cannot_share_an_idempotency_key(
    profile_factory, login_client, tenant_context
):
    profile = profile_factory()
    owner, tokens = login_client(profile)
    payload = meal_request(custom(owner))
    requests = [
        (
            "post",
            "/api/v1/meals",
            {**deepcopy(payload), "name": name},
            {"HTTP_IDEMPOTENCY_KEY": "conflicting-parallel-save"},
        )
        for name in ("First lunch", "Second lunch")
    ]

    responses = race_requests(tokens["access"], requests)

    assert sorted(response.status_code for response in responses) == [201, 409]
    winner = next(response for response in responses if response.status_code == 201)
    loser = next(response for response in responses if response.status_code == 409)
    assert loser.data["error"]["code"] == "IDEMPOTENCY_MISMATCH"
    assert owner.get("/api/v1/meals").data["items"] == [winner.data]
    with tenant_context(profile):
        for model in (Meal, MealRevision, MealIngredient, MealAuditEvent, MealIdempotencyKey):
            assert model.objects.count() == 1, model.__name__


@pytest.mark.concurrency
def test_simultaneous_meal_edits_with_the_same_revision_cannot_overwrite_each_other(
    profile_factory, login_client, tenant_context
):
    profile = profile_factory()
    owner, tokens = login_client(profile)
    created = save(owner, meal_request(custom(owner))).data
    path = f"/api/v1/meals/{created['id']}"

    responses = race_requests(
        tokens["access"],
        [
            ("patch", path, {"name": name}, {"HTTP_IF_MATCH": '"1"'})
            for name in ("First edit", "Second edit")
        ],
    )

    assert sorted(response.status_code for response in responses) == [200, 412]
    winner = next(response for response in responses if response.status_code == 200)
    assert winner.data["revision"] == 2
    assert owner.get(path).data == winner.data
    original = owner.get(f"{path}/revisions/1")
    assert original.status_code == 200
    assert original.data["meal"] == created
    with tenant_context(profile):
        assert Meal.objects.get(pk=created["id"]).current_revision == 2
        revisions = MealRevision.objects.order_by("number").values_list("number", flat=True)
        assert list(revisions) == [1, 2]
        assert list(
            MealAuditEvent.objects.order_by("after_revision").values_list("action", flat=True)
        ) == ["created", "edited"]
