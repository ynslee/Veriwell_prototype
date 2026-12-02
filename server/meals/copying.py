"""Copy frozen meals and private objects, with no recognition side effects."""

import logging
import re
from copy import deepcopy
from datetime import timedelta
from uuid import uuid4

from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone

from accounts.models import AccountProfile
from images.models import Image, ImageAnalysisResult, ImageCopyReservation
from images.services import owner_transaction
from images.storage import ImageStorage, StorageUnavailable
from meals.contract import validate
from meals.errors import MealError
from meals.models import Meal, MealIdempotencyKey
from meals.providers.base import fingerprint
from meals.services import append_revision, check_revision, prepare, read_meal

logger = logging.getLogger(__name__)


def previous_copy(owner, key_hash, body_hash):
    previous = (
        MealIdempotencyKey.objects.select_related("meal")
        .filter(user=owner, key_sha256=key_hash)
        .first()
    )
    if previous and previous.expires_at <= timezone.now():
        previous.delete()
        return None
    if previous:
        if previous.request_sha256 != body_hash:
            raise MealError(
                "IDEMPOTENCY_MISMATCH", "Key was used with a different request.", status=409
            )
        if previous.meal.deleted_at:
            raise MealError("RESOURCE_DELETED", "The copied meal has been deleted.", status=409)
        return previous.response_body
    return None


def remap_entries(prepared):
    """New logical identities, retaining all saved values and derivation references."""
    mapping = {}
    for entry in prepared["ingredients"]:
        mapping[entry["entry_id"]] = str(uuid4())
        entry["entry_id"] = mapping[entry["entry_id"]]
    nutrition = prepared["nutrition"]
    for total in nutrition["nutrients"]:
        total["missing_entry_ids"] = [mapping[value] for value in total["missing_entry_ids"]]
    for key in ("missing_entry_ids", "evidence_entry_ids"):
        if key in nutrition["gi"]:
            nutrition["gi"][key] = [mapping[value] for value in nutrition["gi"][key]]


def copy_meal(owner, source_id, data, revision_header, key):
    validate("MealPatch", data)
    if not key or not re.fullmatch(r"[A-Za-z0-9._:-]{1,128}", key):
        raise MealError("VALIDATION_ERROR", "A valid Idempotency-Key is required.")
    key_hash = fingerprint(f"POST/meals/{source_id}/copy:" + key)
    body_hash = fingerprint({"changes": data, "revision": revision_header})
    with owner_transaction(owner):
        AccountProfile.objects.select_for_update().get(pk=owner.pk)
        previous = previous_copy(owner, key_hash, body_hash)
        if previous is not None:
            return previous
        source = get_object_or_404(
            Meal.objects.select_for_update(), user=owner, pk=source_id, deleted_at__isnull=True
        )
        check_revision(revision_header, source.current_revision)
        source_revision = source.current_revision
        original = read_meal(source)
        prepared = prepare(
            owner, {"logged_at": timezone.now().isoformat(), **data}, previous=original
        )
        remap_entries(prepared)
        source_images = {
            str(image.pk): image
            for image in Image.objects.filter(meal=source, pk__in=original["image_ids"])
        }
        if (
            Image.objects.filter(owner=owner, pk__in=prepared["image_ids"])
            .exclude(Q(meal__isnull=True) | Q(meal=source))
            .exists()
        ):
            raise MealError(
                "IMAGE_ALREADY_ATTACHED", "An image can belong to only one meal.", status=409
            )
        copies = {
            identifier: {
                "id": str(uuid4()),
                "storage_key": f"images/{owner.public_id}/{uuid4()}",
            }
            for identifier in prepared["image_ids"]
            if identifier in source_images
        }
        reservation = ImageCopyReservation.objects.create(
            owner=owner,
            storage_keys=[item["storage_key"] for item in copies.values()],
            expires_at=timezone.now() + timedelta(minutes=30),
        )

    accepted = False
    try:
        if copies:
            storage = ImageStorage()
            for identifier, destination in copies.items():
                image = source_images[identifier]
                storage.copy(image.storage_key, destination["storage_key"], image.content_type)
        with owner_transaction(owner):
            AccountProfile.objects.select_for_update().get(pk=owner.pk)
            previous = previous_copy(owner, key_hash, body_hash)
            if previous is not None:
                return previous
            source = get_object_or_404(
                Meal.objects.select_for_update(), user=owner, pk=source_id, deleted_at__isnull=True
            )
            check_revision(f'"{source_revision}"', source.current_revision)
            pending = ImageCopyReservation.objects.select_for_update().get(pk=reservation.pk)
            if pending.abandoned or pending.expires_at <= timezone.now():
                raise MealError("COPY_EXPIRED", "The copy expired. Please retry.", status=409)
            meal = Meal.objects.create(user=owner, logged_at=prepared["logged_at"])
            image_map = {}
            for identifier, destination in copies.items():
                old = source_images[identifier]
                image = Image.objects.create(
                    **destination,
                    owner=owner,
                    meal=meal,
                    upload_id=uuid4(),
                    content_type=old.content_type,
                    size=old.size,
                    width=old.width,
                    height=old.height,
                    sha256=old.sha256,
                )
                image_map[identifier] = image
            prepared["image_ids"] = [
                str(image_map[value].pk) if value in image_map else value
                for value in prepared["image_ids"]
            ]
            append_revision(meal, prepared, action="created", changed_paths=list(data))
            for result in original["image_analysis_results"]:
                result_image = image_map.get(result["image_id"])
                ImageAnalysisResult.objects.create(
                    owner=owner,
                    meal=meal,
                    image=result_image,
                    image_sha256=result["image_sha256"],
                    backend=result["backend"],
                    payload=deepcopy(result["payload"]),
                    copied_from_id=result["id"],
                )
            response = read_meal(meal)
            MealIdempotencyKey.objects.create(
                user=owner,
                key_sha256=key_hash,
                request_sha256=body_hash,
                meal=meal,
                response_body=response,
                expires_at=timezone.now() + timedelta(hours=24),
            )
            pending.delete()
        accepted = True
        return response
    finally:
        if not accepted:
            abandon_copy(owner, reservation.pk)


def abandon_copy(owner, reservation_id, *, suppress_storage_errors=True):
    with owner_transaction(owner):
        reservation = (
            ImageCopyReservation.objects.select_for_update()
            .filter(owner=owner, pk=reservation_id)
            .first()
        )
        if reservation is None:
            return
        reservation.abandoned = True
        reservation.save(update_fields=["abandoned"])
        keys = list(reservation.storage_keys)
    # Keep abandoned manifests: repeated cleanup also covers delayed storage writes.
    if keys:
        try:
            storage = ImageStorage()
            for storage_key in keys:
                storage.delete(storage_key)
        except StorageUnavailable:
            logger.error("meal_copy_cleanup_failed")
            if not suppress_storage_errors:
                raise


def purge_abandoned_copies(owner):
    with owner_transaction(owner):
        ids = list(
            ImageCopyReservation.objects.filter(owner=owner)
            .filter(Q(abandoned=True) | Q(expires_at__lte=timezone.now()))
            .values_list("id", flat=True)
        )
    for reservation_id in ids:
        abandon_copy(owner, reservation_id, suppress_storage_errors=False)
    return len(ids)
