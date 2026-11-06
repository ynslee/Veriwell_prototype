import hashlib
import json
from io import StringIO
from pathlib import Path
from typing import Any

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import Client

from translations.models import Release

TOKEN = "test-ci-only-token"
HEADERS: dict[str, Any] = {"HTTP_AUTHORIZATION": f"Bearer {TOKEN}"}


@pytest.fixture(autouse=True)
def translation_assets(tmp_path: Path, settings: Any) -> None:
    settings.I18N_TRANSLATIONS_ROOT = tmp_path
    settings.I18N_RELEASE_UPLOAD_TOKEN = TOKEN
    settings.CORS_ALLOWED_ORIGINS = ["http://localhost:8081"]
    (tmp_path / "languages.json").write_text(
        json.dumps(
            [
                {"code": "en", "enabled": True},
                {"code": "fi", "enabled": True},
                {"code": "sv", "enabled": True},
                {"code": "de", "enabled": False},
            ]
        )
    )
    resources = {
        "actions": {"save": "Save", "old": "Old"},
        **{f"count_{form}": "{{count}}" for form in ["zero", "one", "two", "few", "many", "other"]},
    }
    for code in ["en", "fi", "sv", "de"]:
        directory = tmp_path / "locales" / code
        directory.mkdir(parents=True)
        (directory / "common.json").write_text(json.dumps(resources))


def manifest(**overrides: Any) -> dict[str, Any]:
    return {
        "appVersion": "1.0.0",
        "runtimeVersion": "1.0.0",
        "buildNumber": "1",
        "updateId": None,
        "gitSha": "abc123",
        "generatedAt": "2026-10-29T00:00:00Z",
        "keys": ["common:actions.save", "common:count"],
        **overrides,
    }


def register(client: Client, **overrides: Any) -> str:
    response = client.post(
        "/v1/i18n/releases", manifest(**overrides), content_type="application/json", **HEADERS
    )
    assert response.status_code == 201, response.content
    assert response.json()["supported"] is False
    return str(response.json()["id"])


@pytest.mark.django_db
def test_public_bundle_strong_etag_conditional_get_and_all_plural_forms() -> None:
    client = Client()
    release_id = register(client)
    call_command("set_i18n_release_support", release_id, "--supported")
    response = client.get("/v1/translations/fi", HTTP_AUTHORIZATION="Bearer invalid-user-token")
    assert response.status_code == 200
    assert response.json()["lang"] == "fi"
    values = response.json()["resources"]["common"]
    assert values["actions"] == {"save": "Save"}
    assert all(f"count_{form}" in values for form in ["zero", "one", "two", "few", "many", "other"])
    assert response["ETag"] == f'"{hashlib.sha256(response.content).hexdigest()}"'
    assert response["Cache-Control"] == "no-cache"
    for header in [response["ETag"], f"W/{response['ETag']}", "*"]:
        unchanged = client.get("/v1/translations/fi", HTTP_IF_NONE_MATCH=header)
        assert unchanged.status_code == 304
        assert unchanged.content == b""
        assert unchanged["ETag"] == response["ETag"]
        assert unchanged["Cache-Control"] == "no-cache"


@pytest.mark.django_db
def test_unknown_and_disabled_languages_are_not_advertised() -> None:
    client = Client()
    for language in ["unknown", "de", "fi-FI"]:
        assert client.get(f"/v1/translations/{language}").status_code == 404


@pytest.mark.django_db
def test_upload_requires_ci_credential_and_cannot_set_support_status() -> None:
    client = Client()
    assert (
        client.post("/v1/i18n/releases", manifest(), content_type="application/json").status_code
        == 403
    )
    assert client.get("/v1/i18n/keys").status_code == 403
    register(client, supported=True)
    assert Release.objects.get().supported is False
    assert client.get("/v1/translations/fi").json()["resources"] == {}


@pytest.mark.django_db
def test_release_registration_is_idempotent_and_immutable() -> None:
    client = Client()
    release_id = register(client)
    same = client.post("/v1/i18n/releases", manifest(), content_type="application/json", **HEADERS)
    assert same.status_code == 200
    assert same.json()["id"] == release_id
    changed = client.post(
        "/v1/i18n/releases",
        manifest(keys=["common:actions.old"]),
        content_type="application/json",
        **HEADERS,
    )
    assert changed.status_code == 409
    register(client, updateId="ota-update-1")
    register(client, updateId="ota-update-2")
    assert Release.objects.count() == 3


@pytest.mark.django_db
def test_explicit_support_controls_bundle_union_etag_and_removability() -> None:
    client = Client()
    first = register(client, keys=["common:actions.old"])
    second = register(client, buildNumber="2", keys=["common:actions.save"])
    for release_id in [first, second]:
        call_command("set_i18n_release_support", release_id, "--supported")
    before = client.get("/v1/translations/sv")
    assert before.json()["resources"]["common"]["actions"] == {"old": "Old", "save": "Save"}
    call_command("set_i18n_release_support", first, "--unsupported")
    after = client.get("/v1/translations/sv", HTTP_IF_NONE_MATCH=before["ETag"])
    assert after.status_code == 200
    assert after["ETag"] != before["ETag"]
    assert after.json()["resources"]["common"]["actions"] == {"save": "Save"}
    rows = {row["key"]: row for row in client.get("/v1/i18n/keys", **HEADERS).json()["keys"]}
    assert rows["common:actions.old"]["removable"] is True
    assert rows["common:actions.save"]["removable"] is False
    assert rows["common:actions.save"]["languages"] == ["de", "en", "fi", "sv"]
    assert rows["common:actions.old"]["releases"][0]["id"] == first
    assert (
        client.post("/v1/i18n/keys", {}, content_type="application/json", **HEADERS).status_code
        == 405
    )


@pytest.mark.django_db
@pytest.mark.parametrize(
    "overrides",
    [
        {"keys": ["count"]},
        {"keys": ["common:count_few"]},
        {"gitSha": "not-a-sha"},
        {"runtimeVersion": ""},
        {"generatedAt": "invalid"},
    ],
)
def test_invalid_manifests_are_rejected(overrides: dict[str, Any]) -> None:
    response = Client().post(
        "/v1/i18n/releases", manifest(**overrides), content_type="application/json", **HEADERS
    )
    assert response.status_code == 400
    assert not Release.objects.exists()


@pytest.mark.django_db
def test_browser_can_send_validator_and_read_etag() -> None:
    client = Client()
    preflight = client.options(
        "/v1/translations/fi",
        HTTP_ORIGIN="http://localhost:8081",
        HTTP_ACCESS_CONTROL_REQUEST_METHOD="GET",
        HTTP_ACCESS_CONTROL_REQUEST_HEADERS="if-none-match",
    )
    assert "if-none-match" in preflight["Access-Control-Allow-Headers"].lower()
    response = client.get("/v1/translations/fi", HTTP_ORIGIN="http://localhost:8081")
    assert response.status_code == 200
    assert "etag" in response["Access-Control-Expose-Headers"].lower()


@pytest.mark.django_db
def test_manifest_import_requires_explicit_support_to_deliver_translations(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    source = tmp_path / "release.json"
    source.write_text(json.dumps(manifest()))
    call_command("import_i18n_release", str(source))
    assert Release.objects.get().supported is False
    assert Client().get("/v1/translations/fi").json()["resources"] == {}

    # Local development can register through stdin without configuring a CI token.
    monkeypatch.setattr("sys.stdin", StringIO(source.read_text()))
    call_command("import_i18n_release", "-", "--supported")
    assert Release.objects.count() == 1
    assert Release.objects.get().supported is True
    response = Client().get("/v1/translations/fi")
    assert response.json()["resources"]["common"]["actions"]["save"] == "Save"


@pytest.mark.django_db
def test_manifest_import_rejects_conflicts_without_changing_support(tmp_path: Path) -> None:
    source = tmp_path / "release.json"
    source.write_text(json.dumps(manifest()))
    call_command("import_i18n_release", str(source))
    source.write_text(json.dumps(manifest(keys=["common:actions.old"])))
    with pytest.raises(CommandError, match="immutable"):
        call_command("import_i18n_release", str(source), "--supported")
    assert Release.objects.get().supported is False
    assert set(Release.objects.get().keys.values_list("key", flat=True)) == set(manifest()["keys"])


@pytest.mark.django_db
@pytest.mark.parametrize("content", ["not json", '{"keys":["invalid"]}'])
def test_manifest_import_rejects_invalid_input(tmp_path: Path, content: str) -> None:
    source = tmp_path / "release.json"
    source.write_text(content)
    with pytest.raises(CommandError):
        call_command("import_i18n_release", str(source), "--supported")
    assert not Release.objects.exists()
