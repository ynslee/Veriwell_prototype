"""Upload orchestration; storage transfers run outside database transactions."""

import logging
from contextlib import contextmanager
from uuid import UUID, uuid4

from django.db import connection, transaction

from accounts.models import AccountProfile
from common.api_errors import ApiConflict
from images.models import AnalysisJob, Image
from images.storage import ImageStorage, StorageUnavailable
from images.validation import ValidatedImage

logger = logging.getLogger(__name__)


@contextmanager
def owner_transaction(owner):
    with transaction.atomic():
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT set_config('veriwell.user_id', %s, true)", [str(owner.public_id)]
            )
        yield


def previous_upload(owner, upload_id: UUID, validated: ValidatedImage):
    image = Image.objects.filter(owner=owner, upload_id=upload_id).first()
    if image and image.deleted_at is not None:
        raise ApiConflict("RESOURCE_DELETED", "The uploaded image has been deleted.")
    if image and image.sha256 != validated.sha256:
        raise ApiConflict("IDEMPOTENCY_MISMATCH", "Use a new upload ID for a different image.")
    return image


def upload_image(owner, upload_id: UUID, validated: ValidatedImage) -> Image:
    with owner_transaction(owner):
        previous = previous_upload(owner, upload_id, validated)
        if previous:
            return previous

    storage = ImageStorage()
    key = f"images/{owner.public_id}/{uuid4()}"
    accepted = False
    try:
        storage.put(key, validated.data, validated.content_type)
        with owner_transaction(owner):
            # Serialize only this owner's brief finalization, including simultaneous retries.
            AccountProfile.objects.select_for_update().get(pk=owner.pk)
            previous = previous_upload(owner, upload_id, validated)
            if previous:
                return previous
            image = Image.objects.create(
                owner=owner,
                upload_id=upload_id,
                storage_key=key,
                content_type=validated.content_type,
                size=len(validated.data),
                width=validated.width,
                height=validated.height,
                sha256=validated.sha256,
            )
            AnalysisJob.objects.create(image=image)
        accepted = True
        return image
    finally:
        if not accepted:
            try:
                storage.delete(key)
            except StorageUnavailable:
                # Do not log user data or keys. Periodic reconciliation handles crash orphans too.
                logger.error("image_upload_cleanup_failed")
