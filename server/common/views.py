"""Operational endpoints; responses intentionally reveal no configuration details."""

from django.db import DatabaseError, connections, transaction
from django.http import JsonResponse
from django.views.decorators.http import require_GET


@require_GET
@transaction.non_atomic_requests
def live(_request: object) -> JsonResponse:
    """Return success when the process can serve requests."""
    return JsonResponse({"status": "ok"})


@require_GET
@transaction.non_atomic_requests
def ready(_request: object) -> JsonResponse:
    """Return success only when PostgreSQL accepts a simple query."""
    try:
        with connections["default"].cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except DatabaseError:
        return JsonResponse({"status": "unavailable"}, status=503)
    return JsonResponse({"status": "ok"})
