from typing import Any

from rest_framework.exceptions import APIException, ValidationError
from rest_framework.views import exception_handler as drf_exception_handler


class ApiConflict(APIException):
    status_code = 409

    def __init__(self, code: str, message: str, details: dict[str, Any] | None = None) -> None:
        self.api_code = code
        self.api_message = message
        self.api_details = details or {}
        super().__init__(detail=message, code=code)


def api_exception_handler(exc: Exception, context: dict[str, Any]) -> Any:
    response = drf_exception_handler(exc, context)
    if response is None:
        return None

    request = context.get("request")
    path = getattr(request, "path", "")
    is_glucose_api = path.startswith(
        (
            "/api/v1/glucose-entries",
            "/api/v1/tags",
            "/api/v1/meals",
            "/api/v1/meal-previews",
            "/api/v1/foods",
            "/api/v1/food-providers",
            "/api/v1/nutrient-components",
            "/api/v1/custom-foods",
            "/api/v1/symptoms",
            "/api/v1/me/nutrition-display-preferences",
            "/api/v1/today",
            "/api/v1/images",
            "/api/v1/me/today-preferences",
        )
    )
    if not is_glucose_api:
        return response

    if isinstance(exc, ValidationError):
        response.status_code = 422
        response.data = {
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Invalid request",
                "details": response.data,
            }
        }
        return response

    status_codes = {
        400: ("BAD_REQUEST", "Malformed request"),
        401: ("AUTHENTICATION_REQUIRED", "Authentication required"),
        403: ("OPERATION_NOT_PERMITTED", "Operation not permitted"),
        404: ("NOT_FOUND", "Resource not found"),
    }
    if isinstance(exc, ApiConflict) or hasattr(exc, "api_code"):
        code = exc.api_code
        message = getattr(exc, "api_message", "Request failed")
        details = getattr(exc, "api_details", {})
    else:
        code, message = status_codes.get(
            response.status_code,
            ("REQUEST_FAILED", "Request failed"),
        )
        details = {}

    response.data = {"error": {"code": code, "message": message, "details": details}}
    return response
