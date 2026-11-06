from typing import Any

from django.db import transaction

from translations.models import Release, ReleaseKey, TranslationKey


class ReleaseManifestConflict(Exception):
    pass


@transaction.atomic
def register_release(data: dict[str, Any]) -> tuple[Release, bool]:
    """Register validated metadata without inferring release support."""
    release, created = Release.objects.get_or_create(
        app_version=data["appVersion"],
        runtime_version=data["runtimeVersion"],
        build_number=data["buildNumber"],
        update_id=data["updateId"] or "",
        git_sha=data["gitSha"],
        defaults={"generated_at": data["generatedAt"]},
    )
    release = Release.objects.select_for_update().get(pk=release.pk)
    if not created and set(release.keys.values_list("key", flat=True)) != set(data["keys"]):
        raise ReleaseManifestConflict("Release manifest is immutable.")
    if created:
        TranslationKey.objects.bulk_create(
            [TranslationKey(key=key) for key in data["keys"]], ignore_conflicts=True
        )
        ReleaseKey.objects.bulk_create(
            [ReleaseKey(release=release, key_id=key) for key in data["keys"]]
        )
    return release, created
