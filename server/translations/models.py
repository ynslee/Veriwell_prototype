from __future__ import annotations

import uuid

from django.db import models


class TranslationKey(models.Model):
    key = models.CharField(max_length=255, primary_key=True)

    class Meta:
        db_table = "i18n_keys"


class Release(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    app_version = models.CharField(max_length=100)
    runtime_version = models.CharField(max_length=100)
    build_number = models.CharField(max_length=100)
    update_id = models.CharField(max_length=128, blank=True, default="")
    git_sha = models.CharField(max_length=64)
    generated_at = models.DateTimeField()
    supported = models.BooleanField(default=False)
    keys: models.ManyToManyField[TranslationKey, TranslationKey] = models.ManyToManyField(
        TranslationKey, through="ReleaseKey", related_name="releases"
    )

    class Meta:
        db_table = "i18n_releases"
        constraints = [
            models.UniqueConstraint(
                fields=["app_version", "runtime_version", "build_number", "update_id", "git_sha"],
                name="i18n_release_identity",
            )
        ]


class ReleaseKey(models.Model):
    release = models.ForeignKey(Release, on_delete=models.CASCADE)
    key = models.ForeignKey(TranslationKey, on_delete=models.PROTECT)

    class Meta:
        db_table = "i18n_release_keys"
        constraints = [
            models.UniqueConstraint(fields=["release", "key"], name="i18n_release_key_unique")
        ]
