from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken
from rest_framework_simplejwt.tokens import AccessToken

from accounts.models import AccountProfile
from tests.factories import TEST_PASSWORD

pytestmark = [pytest.mark.django_db(transaction=True), pytest.mark.integration]


def test_user_cannot_revoke_another_accounts_refresh_token(profile_factory, login_client):
    owner, owner_tokens = login_client(profile_factory())
    _, other_tokens = login_client(profile_factory())

    rejected = owner.post(
        "/api/v1/auth/logout/", {"refresh": other_tokens["refresh"]}, format="json"
    )

    assert rejected.status_code == 400
    for tokens in (owner_tokens, other_tokens):
        refreshed = owner.post(
            "/api/v1/auth/token/refresh/", {"refresh": tokens["refresh"]}, format="json"
        )
        assert refreshed.status_code == 200, refreshed.data
        assert refreshed.data["refresh"] != tokens["refresh"]


def test_expired_access_is_rejected_and_refresh_restores_the_same_account(
    profile_factory, login_client, api_client
):
    profile = profile_factory()
    _, tokens = login_client(profile)
    expired = AccessToken(tokens["access"])
    expired.set_exp(lifetime=timedelta(seconds=-1))
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {expired}")

    assert api_client.get("/api/v1/glucose-entries").status_code == 401
    assert api_client.get("/api/v1/meals").status_code == 401
    restored = api_client.post(
        "/api/v1/auth/token/refresh/", {"refresh": tokens["refresh"]}, format="json"
    )
    assert restored.status_code == 200, restored.data
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {restored.data['access']}")
    response = api_client.get("/api/v1/me/")
    assert response.status_code == 200
    assert response.data["id"] == str(profile.public_id)
    assert api_client.get("/api/v1/glucose-entries").data["items"] == []
    assert api_client.get("/api/v1/meals").data["items"] == []


@pytest.mark.parametrize("authorization", [None, "Bearer invalid-test-token"])
@pytest.mark.parametrize(
    "method,path",
    [
        ("GET", "/api/v1/me/"),
        ("PATCH", "/api/v1/me/"),
        ("GET", "/api/v1/glucose-entries"),
        ("POST", "/api/v1/glucose-entries"),
        ("POST", "/api/v1/tags"),
        ("GET", "/api/v1/meals"),
        ("POST", "/api/v1/meals"),
        ("POST", "/api/v1/custom-foods"),
        ("POST", "/api/v1/meal-previews"),
        ("PUT", "/api/v1/me/nutrition-display-preferences"),
        ("GET", "/api/v1/today"),
        ("PATCH", "/api/v1/me/today-preferences"),
    ],
)
def test_health_data_requires_valid_bearer_authentication(api_client, authorization, method, path):
    if authorization:
        api_client.credentials(HTTP_AUTHORIZATION=authorization)

    response = api_client.generic(method, path, data="{}", content_type="application/json")

    assert response.status_code == 401, response.data
    assert response["WWW-Authenticate"].startswith("Bearer")


@pytest.mark.parametrize(
    "email,password", [("invalid-email", TEST_PASSWORD), ("rejected@example.test", "short")]
)
def test_rejected_signup_leaves_no_identity_or_refresh_token(api_client, email, password):
    rejected = api_client.post(
        "/api/v1/auth/register/",
        {"email": email, "password": password, "displayName": "Synthetic rejected user"},
        format="json",
    )

    assert rejected.status_code == 400
    assert get_user_model().objects.count() == 0
    assert AccountProfile.objects.count() == 0
    assert OutstandingToken.objects.count() == 0


def test_repeated_failed_logins_are_throttled_without_issuing_tokens(
    api_client, profile_factory, settings
):
    profile = profile_factory()
    permitted = int(settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["login"].split("/")[0])
    for _ in range(permitted):
        response = api_client.post(
            "/api/v1/auth/token/",
            {"email": profile.email, "password": "Incorrect synthetic password"},
            format="json",
        )
        assert response.status_code == 400

    throttled = api_client.post(
        "/api/v1/auth/token/",
        {"email": profile.email, "password": TEST_PASSWORD},
        format="json",
    )

    assert throttled.status_code == 429
    assert int(throttled["Retry-After"]) > 0
    assert OutstandingToken.objects.count() == 0
