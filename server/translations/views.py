import hashlib
import hmac
import json

from django.conf import settings
from django.db import transaction
from django.http import HttpRequest, HttpResponse, HttpResponseNotModified, JsonResponse
from django.utils.http import parse_etags
from django.views.decorators.http import require_GET
from rest_framework.permissions import BasePermission
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from translations.catalog import filter_resources, keys_in, read_language, registry
from translations.models import Release, ReleaseKey, TranslationKey
from translations.serializers import ReleaseManifestSerializer


@require_GET
def language_bundle(request: HttpRequest, lang: str) -> HttpResponse:
    try:
        if not any(item["code"] == lang and item["enabled"] for item in registry()):
            return JsonResponse({"error": "Not found."}, status=404)
        retained = set(
            TranslationKey.objects.filter(releases__supported=True).values_list("key", flat=True)
        )
        resources = filter_resources(read_language(lang), retained)
    except (OSError, ValueError, TypeError):
        return JsonResponse({"error": "Translations unavailable."}, status=503)
    content = json.dumps(
        {"lang": lang, "resources": resources},
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    etag = f'"{hashlib.sha256(content).hexdigest()}"'
    supplied = [
        value.removeprefix("W/") for value in parse_etags(request.headers.get("If-None-Match", ""))
    ]
    response = (
        HttpResponseNotModified()
        if etag in supplied or "*" in supplied
        else HttpResponse(content, content_type="application/json")
    )
    response["ETag"] = etag
    response["Cache-Control"] = "no-cache"
    return response


class ReleaseCredential(BasePermission):
    def has_permission(self, request: Request, view: APIView) -> bool:
        token = settings.I18N_RELEASE_UPLOAD_TOKEN
        return bool(token) and hmac.compare_digest(
            request.headers.get("Authorization", "").encode(), f"Bearer {token}".encode()
        )


class ReleaseManifestView(APIView):
    authentication_classes: list = []
    permission_classes = [ReleaseCredential]

    def post(self, request: Request) -> Response:
        serializer = ReleaseManifestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        with transaction.atomic():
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
                return Response({"error": "Release manifest is immutable."}, status=409)
            if created:
                TranslationKey.objects.bulk_create(
                    [TranslationKey(key=key) for key in data["keys"]], ignore_conflicts=True
                )
                ReleaseKey.objects.bulk_create(
                    [ReleaseKey(release=release, key_id=key) for key in data["keys"]]
                )
        return Response(
            {"id": str(release.pk), "supported": release.supported}, status=201 if created else 200
        )


class KeyUsageView(APIView):
    authentication_classes: list = []
    permission_classes = [ReleaseCredential]

    def get(self, request: Request) -> Response:
        present: dict[str, list[str]] = {}
        try:
            for language in registry():
                try:
                    catalog = read_language(language["code"])
                except (OSError, ValueError):
                    continue
                for key in keys_in(catalog):
                    present.setdefault(key, []).append(language["code"])
        except (OSError, ValueError, TypeError):
            return Response({"error": "Translations unavailable."}, status=503)
        recorded = {
            item.key: list(item.releases.all())
            for item in TranslationKey.objects.prefetch_related("releases")
        }
        rows = []
        for key in sorted(present.keys() | recorded.keys()):
            releases = recorded.get(key, [])
            rows.append(
                {
                    "key": key,
                    "languages": sorted(present.get(key, [])),
                    "releases": [
                        {
                            "id": str(item.pk),
                            "appVersion": item.app_version,
                            "runtimeVersion": item.runtime_version,
                            "buildNumber": item.build_number,
                            "updateId": item.update_id or None,
                            "gitSha": item.git_sha,
                            "supported": item.supported,
                        }
                        for item in releases
                    ],
                    "removable": not any(item.supported for item in releases),
                }
            )
        return Response({"keys": rows})
