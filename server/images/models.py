import uuid

from django.db import models

from accounts.models import AccountProfile


class Image(models.Model):
    class Status(models.TextChoices):
        UPLOADED = "uploaded", "Uploaded"
        PROCESSING = "processing", "Processing"
        ANALYZED = "analyzed", "Analyzed"
        FAILED = "failed", "Failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(
        AccountProfile, to_field="public_id", on_delete=models.CASCADE, related_name="images"
    )
    meal = models.ForeignKey(
        "meals.Meal", null=True, blank=True, on_delete=models.CASCADE, related_name="images"
    )
    storage_key = models.CharField(max_length=255, unique=True)
    content_type = models.CharField(max_length=32)
    size = models.PositiveIntegerField()
    width = models.PositiveIntegerField()
    height = models.PositiveIntegerField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.UPLOADED)
    created_at = models.DateTimeField(auto_now_add=True)
    # Retained with the image so uncertain-response retries stay idempotent.
    upload_id = models.UUIDField()
    sha256 = models.CharField(max_length=64)
    deleted_at = models.DateTimeField(null=True, blank=True)
    purged_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "images"
        constraints = [
            models.UniqueConstraint(
                fields=("owner", "meal", "id"), name="image_owner_meal_id_unique"
            ),
            models.UniqueConstraint(
                fields=("owner", "upload_id"), name="image_owner_upload_unique"
            ),
            models.CheckConstraint(condition=models.Q(size__gt=0), name="image_size_positive"),
            models.CheckConstraint(
                condition=models.Q(width__gt=0, height__gt=0), name="image_dimensions_positive"
            ),
            models.CheckConstraint(
                condition=models.Q(status__in=["uploaded", "processing", "analyzed", "failed"]),
                name="image_status_valid",
            ),
        ]
        indexes = [models.Index(fields=("owner", "-created_at", "-id"), name="image_owner_created")]


class AnalysisJob(models.Model):
    """Durable queue entry; a future worker will claim jobs and store results separately."""

    image = models.OneToOneField(Image, primary_key=True, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "image_analysis_jobs"


class ImageDeletionJob(models.Model):
    """Retain cleanup work until object storage confirms deletion."""

    image = models.OneToOneField(Image, primary_key=True, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "image_deletion_jobs"


class ImageAnalysisResult(models.Model):
    """Frozen output, independent of editable ingredients and image retention.

    A null image denotes an outdated result copied without its original attachment.
    This is persistence for the analyzer interface, not an analysis execution path.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(AccountProfile, to_field="public_id", on_delete=models.CASCADE)
    meal = models.ForeignKey("meals.Meal", on_delete=models.CASCADE, related_name="image_results")
    image = models.ForeignKey(Image, null=True, on_delete=models.SET_NULL, related_name="results")
    image_sha256 = models.CharField(max_length=64)
    backend = models.CharField(max_length=120)
    payload = models.JSONField()
    copied_from_id = models.UUIDField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "image_analysis_results"


class ImageCopyReservation(models.Model):
    """Destination keys recorded before I/O, so interrupted copies can be erased."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(AccountProfile, to_field="public_id", on_delete=models.CASCADE)
    storage_keys = models.JSONField(default=list)
    expires_at = models.DateTimeField(db_index=True)
    abandoned = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "image_copy_reservations"
