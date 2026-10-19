from django.test import Client, override_settings


@override_settings(CORS_ALLOWED_ORIGINS=["http://localhost:8081"])
def test_allowed_expo_web_origin_receives_cors_header() -> None:
    response = Client().get("/health/live", HTTP_ORIGIN="http://localhost:8081")

    assert response.status_code == 200
    assert response["Access-Control-Allow-Origin"] == "http://localhost:8081"


@override_settings(CORS_ALLOWED_ORIGINS=["http://localhost:8081"])
def test_unlisted_origin_is_not_granted_cors_access() -> None:
    response = Client().get("/health/live", HTTP_ORIGIN="http://evil.example")

    assert response.status_code == 200
    assert "Access-Control-Allow-Origin" not in response


@override_settings(CORS_ALLOWED_ORIGINS=["http://localhost:8081"])
def test_glucose_post_preflight_allows_auth_headers() -> None:
    response = Client().options(
        "/api/v1/glucose-entries",
        HTTP_ORIGIN="http://localhost:8081",
        HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
        HTTP_ACCESS_CONTROL_REQUEST_HEADERS="authorization,content-type",
    )

    assert response.status_code == 200
    assert response["Access-Control-Allow-Origin"] == "http://localhost:8081"
    assert "POST" in response["Access-Control-Allow-Methods"]
    assert "authorization" in response["Access-Control-Allow-Headers"].lower()
    assert "content-type" in response["Access-Control-Allow-Headers"].lower()
