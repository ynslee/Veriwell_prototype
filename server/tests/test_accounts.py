import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client
from rest_framework.test import APIClient

from accounts.models import AccountProfile

REGISTER_URL = "/api/v1/auth/register/"
TOKEN_URL = "/api/v1/auth/token/"
REFRESH_URL = "/api/v1/auth/token/refresh/"
LOGOUT_URL = "/api/v1/auth/logout/"
PROFILE_URL = "/api/v1/me/"
PASSWORD = "A-long-unrelated-passphrase-724!"


@pytest.fixture
def client() -> APIClient:
    cache.clear()
    return APIClient()


def register_account(
    client: APIClient,
    *,
    email: str = "person@example.test",
    display_name: str = "VeriWell Test User",
) -> dict[str, object]:
    response = client.post(
        REGISTER_URL,
        {"email": email, "password": PASSWORD, "displayName": display_name},
        format="json",
    )
    assert response.status_code == 201, response.data
    return response.data


@pytest.mark.django_db
def test_registration_normalizes_email_and_stores_hashed_password(client: APIClient) -> None:
    response = client.post(
        REGISTER_URL,
        {
            "email": "  Person@Example.Test ",
            "password": PASSWORD,
            "displayName": "Test Person",
        },
        format="json",
    )

    assert response.status_code == 201
    assert response.data["email"] == "person@example.test"
    assert response.data["displayName"] == "Test Person"
    assert response.data["preferredGlucoseUnit"] == "mmol/L"
    assert response.data["timezone"] == "UTC"
    assert "password" not in response.data
    user = get_user_model().objects.get(username="person@example.test")
    assert user.check_password(PASSWORD)
    assert user.password != PASSWORD


@pytest.mark.django_db
def test_admin_can_add_user_with_matching_profile() -> None:
    admin_user = get_user_model().objects.create_superuser(
        username="admin@example.test",
        email="admin@example.test",
        password=PASSWORD,
    )
    client = Client()
    assert client.login(username=admin_user.username, password=PASSWORD)

    response = client.post(
        "/admin/auth/user/add/",
        {
            "email": "  New.User@Example.Test ",
            "password1": PASSWORD,
            "password2": PASSWORD,
            "profile-TOTAL_FORMS": "1",
            "profile-INITIAL_FORMS": "0",
            "profile-MIN_NUM_FORMS": "1",
            "profile-MAX_NUM_FORMS": "1",
            "profile-0-display_name": "New User",
            "profile-0-preferred_glucose_unit": "mmol/L",
            "profile-0-timezone": "Europe/Helsinki",
            "_save": "Save",
        },
    )

    assert response.status_code == 302
    user = get_user_model().objects.get(username="new.user@example.test")
    assert user.email == "new.user@example.test"
    assert user.check_password(PASSWORD)
    profile = AccountProfile.objects.get(user=user)
    assert profile.email == user.email
    assert profile.display_name == "New User"
    assert profile.timezone == "Europe/Helsinki"


@pytest.mark.django_db
def test_registration_rejects_weak_password_and_duplicate_email(client: APIClient) -> None:
    weak_password = client.post(
        REGISTER_URL,
        {"email": "weak@example.test", "password": "short", "displayName": "Test"},
        format="json",
    )
    assert weak_password.status_code == 400
    assert "password" in weak_password.data
    assert AccountProfile.objects.count() == 0

    register_account(client)
    duplicate = client.post(
        REGISTER_URL,
        {
            "email": "PERSON@example.test",
            "password": PASSWORD,
            "displayName": "Duplicate",
        },
        format="json",
    )
    assert duplicate.status_code == 400
    assert "email" in duplicate.data
    assert AccountProfile.objects.count() == 1


@pytest.mark.django_db
def test_login_is_case_insensitive_and_profile_requires_authentication(
    client: APIClient,
) -> None:
    register_account(client)
    unauthenticated = client.get(PROFILE_URL)
    assert unauthenticated.status_code == 401

    login = client.post(
        TOKEN_URL,
        {"email": "PERSON@example.test", "password": PASSWORD},
        format="json",
    )
    assert login.status_code == 200
    assert set(login.data) == {"access", "refresh"}

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
    profile = client.get(PROFILE_URL)
    assert profile.status_code == 200
    assert profile.data["email"] == "person@example.test"
    assert profile.data["displayName"] == "VeriWell Test User"


@pytest.mark.django_db
def test_login_failure_does_not_disclose_account_existence(client: APIClient) -> None:
    register_account(client)
    wrong_password = client.post(
        TOKEN_URL,
        {"email": "person@example.test", "password": "incorrect password"},
        format="json",
    )
    unknown_email = client.post(
        TOKEN_URL,
        {"email": "missing@example.test", "password": "incorrect password"},
        format="json",
    )

    assert wrong_password.status_code == unknown_email.status_code == 400
    assert wrong_password.data == unknown_email.data


@pytest.mark.django_db
def test_profile_update_validates_timezone_and_does_not_allow_email_change(
    client: APIClient,
) -> None:
    register_account(client)
    login = client.post(
        TOKEN_URL,
        {"email": "person@example.test", "password": PASSWORD},
        format="json",
    )
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")

    updated = client.patch(
        PROFILE_URL,
        {"preferredGlucoseUnit": "mg/dL", "timezone": "Europe/Helsinki"},
        format="json",
    )
    assert updated.status_code == 200
    assert updated.data["preferredGlucoseUnit"] == "mg/dL"
    assert updated.data["timezone"] == "Europe/Helsinki"

    invalid_timezone = client.patch(
        PROFILE_URL,
        {"timezone": "Mars/Olympus_Mons"},
        format="json",
    )
    assert invalid_timezone.status_code == 400

    email_change = client.patch(
        PROFILE_URL,
        {"email": "new@example.test"},
        format="json",
    )
    assert email_change.status_code == 400


@pytest.mark.django_db
def test_refresh_rotates_tokens_and_logout_revokes_refresh(client: APIClient) -> None:
    register_account(client)
    login = client.post(
        TOKEN_URL,
        {"email": "person@example.test", "password": PASSWORD},
        format="json",
    )
    old_refresh = login.data["refresh"]

    rotated = client.post(REFRESH_URL, {"refresh": old_refresh}, format="json")
    assert rotated.status_code == 200
    assert rotated.data["refresh"] != old_refresh

    old_token_reuse = client.post(REFRESH_URL, {"refresh": old_refresh}, format="json")
    assert old_token_reuse.status_code == 401

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {rotated.data['access']}")
    logout = client.post(LOGOUT_URL, {"refresh": rotated.data["refresh"]}, format="json")
    assert logout.status_code == 204

    revoked_refresh = client.post(
        REFRESH_URL,
        {"refresh": rotated.data["refresh"]},
        format="json",
    )
    assert revoked_refresh.status_code == 401


@pytest.mark.django_db
def test_profile_endpoint_never_selects_another_account(client: APIClient) -> None:
    register_account(client)
    first_login = client.post(
        TOKEN_URL,
        {"email": "person@example.test", "password": PASSWORD},
        format="json",
    )
    register_account(client, email="second@example.test", display_name="Second User")
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {first_login.data['access']}")

    profile = client.get(PROFILE_URL)

    assert profile.status_code == 200
    assert profile.data["email"] == "person@example.test"
