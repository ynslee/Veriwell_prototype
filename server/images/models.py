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
