"""Meal attachments and retryable erasure, with storage I/O outside DB transactions."""

from uuid import UUID

from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from common.api_errors import ApiConflict
from images import services
from images.models import AnalysisJob, Image, ImageDeletionJob


def validate_image_ids(owner, identifiers):
    ids = [UUID(str(value)) for value in identifiers]
    if len(ids) != len(set(ids)):
        raise ValidationError({"image_ids": "Select each image once."})
    if Image.objects.filter(owner=owner, pk__in=ids, deleted_at__isnull=True).count() != len(ids):
        raise NotFound("Image not found.")
    return [str(value) for value in ids]


def attach_images(meal, identifiers):
    images = list(
        Image.objects.select_for_update()
        .filter(owner=meal.user, pk__in=identifiers, deleted_at__isnull=True)
        .order_by("id")
    )
    if len(images) != len(identifiers):
        raise NotFound("Image not found.")
    if any(image.meal_id is not None and image.meal_id != meal.pk for image in images):
        raise ApiConflict("IMAGE_ALREADY_ATTACHED", "An image can belong to only one meal.")
    Image.objects.filter(pk__in=[image.pk for image in images]).update(meal=meal)


def enqueue_meal_image_deletion(meal):
    """Called inside the meal deletion transaction; historical attachments are included."""
    images = list(Image.objects.select_for_update().filter(meal=meal).order_by("id"))
    enqueue_image_deletion(images)


def enqueue_image_deletion(images):
    """Revoke access and retain cleanup work within the caller's transaction."""
    if any(
        image.deleted_at is None and image.status == Image.Status.PROCESSING for image in images
    ):
        raise ApiConflict(
            "ANALYSIS_IN_PROGRESS", "An image cannot be changed while analysis is in progress."
        )
    now = timezone.now()
    Image.objects.filter(pk__in=[image.pk for image in images], deleted_at__isnull=True).update(
        deleted_at=now
    )
    AnalysisJob.objects.filter(image__in=images).delete()
    for image in images:
        if image.purged_at is None:
            ImageDeletionJob.objects.get_or_create(image=image)


def purge_image_deletions(owner, meal_id=None):
    """Safe to retry after partial failure or process death, including concurrent retries."""
    with services.owner_transaction(owner):
        jobs = ImageDeletionJob.objects.filter(image__owner=owner)
        if meal_id is not None:
            jobs = jobs.filter(image__meal_id=meal_id)
        pending = list(jobs.values_list("image_id", "image__storage_key"))
    if not pending:
        return 0
    storage = services.ImageStorage()
    for image_id, key in pending:
        storage.delete(key)
        with services.owner_transaction(owner):
            Image.objects.filter(pk=image_id, deleted_at__isnull=False).update(
                purged_at=timezone.now()
            )
            ImageDeletionJob.objects.filter(image_id=image_id).delete()
    return len(pending)
