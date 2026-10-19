from __future__ import annotations

import uuid
from typing import Any

from django.db import models
from django.db.models import Q

from accounts.models import AccountProfile
from glucose.fields import PostgreSQLEnumField


class GlucoseContext(models.TextChoices):
    FASTING = "fasting", "Fasting"
    BEFORE_MEAL = "before_meal", "Before meal"
    AFTER_MEAL = "after_meal", "After meal"
    BEDTIME = "bedtime", "Bedtime"
    EXERCISE = "exercise", "Exercise"
    OTHER = "other", "Other"


class GlucoseSource(models.TextChoices):
    MANUAL = "manual", "Manual"
    DEVICE = "device", "Device"


class GlucoseEntry(models.Model):
    Context = GlucoseContext
    Source = GlucoseSource

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        AccountProfile,
        to_field="public_id",
        db_column="user_id",
        on_delete=models.CASCADE,
        related_name="glucose_entries",
    )
    glucose_mg_dl = models.DecimalField(max_digits=8, decimal_places=3)
    original_value = models.DecimalField(
        max_digits=12,
        decimal_places=5,
        null=True,
        blank=True,
    )
    original_unit = models.CharField(max_length=16, null=True, blank=True)
    measured_at = models.DateTimeField()
    context = PostgreSQLEnumField(
        max_length=16,
        choices=Context.choices,
        enum_type="glucose_context",
    )
    note = models.TextField(null=True, blank=True)
    source = PostgreSQLEnumField(
        max_length=8,
        choices=Source.choices,
        default=Source.MANUAL,
        enum_type="glucose_source",
    )
    tags: models.ManyToManyField[Tag, Any] = models.ManyToManyField(
        "Tag",
        through="GlucoseEntryTag",
        related_name="entries",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "glucose_entries"
        constraints = [
            models.CheckConstraint(
                condition=Q(glucose_mg_dl__gt=0),
                name="glucose_value_positive",
            ),
            models.CheckConstraint(
                condition=Q(context__in=GlucoseContext.values),
                name="glucose_context_valid",
            ),
            models.CheckConstraint(
                condition=Q(source__in=GlucoseSource.values),
                name="glucose_source_valid",
            ),
            models.UniqueConstraint(fields=("user", "id"), name="glucose_user_id_unique"),
        ]
        indexes = [
            models.Index(
                fields=("user", "-measured_at", "-id"),
                name="glucose_user_meas_idx",
            ),
        ]


class Tag(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        AccountProfile,
        to_field="public_id",
        db_column="user_id",
        on_delete=models.CASCADE,
        related_name="tags",
    )
    name = models.CharField(max_length=64)
    normalized_name = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    archived_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "tags"
        constraints = [
            models.UniqueConstraint(
                fields=("user", "normalized_name"),
                name="tags_user_name_uniq",
            ),
            models.UniqueConstraint(fields=("user", "id"), name="tags_user_id_unique"),
        ]
        indexes = [
            models.Index(
                fields=("user", "name"),
                condition=Q(archived_at__isnull=True),
                name="tags_user_active_idx",
            ),
        ]


class GlucoseEntryTag(models.Model):
    user = models.ForeignKey(
        AccountProfile,
        to_field="public_id",
        db_column="user_id",
        on_delete=models.CASCADE,
    )
    glucose_entry = models.ForeignKey(
        GlucoseEntry,
        db_column="glucose_entry_id",
        on_delete=models.CASCADE,
    )
    tag = models.ForeignKey(Tag, db_column="tag_id", on_delete=models.CASCADE)

    class Meta:
        db_table = "glucose_entry_tags"
        constraints = [
            models.UniqueConstraint(
                fields=("glucose_entry", "tag"),
                name="glucose_entry_tag_uniq",
            ),
        ]
        indexes = [
            models.Index(fields=("tag", "glucose_entry"), name="entry_tags_tag_entry_idx"),
        ]
