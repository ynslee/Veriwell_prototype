"""Operational endpoints; responses intentionally reveal no configuration details."""

from django.db import DatabaseError, connections
from django.http import JsonResponse
from django.views.decorators.http import require_GET


@require_GET
def live(_request: object) -> JsonResponse:
    """Return success when the process can serve requests."""
    return JsonResponse({"status": "ok"})


@require_GET
def ready(_request: object) -> JsonResponse:
    """Return success only when PostgreSQL accepts a simple query."""
    try:
        with connections["default"].cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except DatabaseError:
        return JsonResponse({"status": "unavailable"}, status=503)
    return JsonResponse({"status": "ok"})
