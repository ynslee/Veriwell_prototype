"""Persistence boundary for future analyzers; no analyzer is invoked here."""

from django.shortcuts import get_object_or_404

from images.analysis import AnalysisResult
from images.models import Image, ImageAnalysisResult
from images.services import owner_transaction
from meals.models import Meal, MealRevision


def store_result(owner, image_id, image_sha256: str, result: AnalysisResult):
    """Discard late output if its exact input is no longer a current attachment.

    A future execution service must enforce entitlement and its attempt/timeout
    lifecycle before calling this boundary. Image identity/checksum are required.
    """
    with owner_transaction(owner):
        candidate = Image.objects.filter(owner=owner, pk=image_id).first()
        if candidate is None or candidate.meal_id is None:
            return None
        meal = get_object_or_404(Meal.objects.select_for_update(), user=owner, pk=candidate.meal_id)
        image = Image.objects.select_for_update().get(pk=image_id, owner=owner)
        current = MealRevision.objects.get(meal=meal, number=meal.current_revision)
        if (
            meal.deleted_at is not None
            or image.deleted_at is not None
            or image.sha256 != image_sha256
            or str(image.pk) not in current.image_ids
        ):
            return None
        if not result.backend or len(result.backend) > 120 or not isinstance(result.payload, dict):
            raise ValueError("Invalid analyzer result.")
        return ImageAnalysisResult.objects.create(
            owner=owner,
            meal=meal,
            image=image,
            image_sha256=image_sha256,
            backend=result.backend,
            payload=result.payload,
        )


def meal_results(meal, image_ids):
    return [
        {
            "id": str(row.pk),
            "image_id": str(row.image_id) if row.image_id else None,
            "image_sha256": row.image_sha256,
            "backend": row.backend,
            "payload": row.payload,
            "status": (
                "current"
                if row.image_id
                and str(row.image_id) in image_ids
                and row.image.deleted_at is None
                and row.image.sha256 == row.image_sha256
                else "outdated"
            ),
            "copied_from_id": str(row.copied_from_id) if row.copied_from_id else None,
            "created_at": row.created_at.isoformat(),
        }
        for row in meal.image_results.select_related("image").order_by("created_at", "id")
    ]
