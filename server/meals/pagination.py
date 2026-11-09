from collections.abc import Callable
from typing import Any

from django.core import signing
from django.db.models import Q, QuerySet
from rest_framework.request import Request

from meals.errors import MealError
from meals.providers.base import fingerprint
from meals.validation import timestamp, uuid

SALT = "veriwell.meals.cursor.v1"


def scope(request: Request, owner: str) -> str:
    return fingerprint(
        {
            "user": owner,
            "path": request.path,
            "filters": {
                k: v for k, v in request.query_params.items() if k not in {"cursor", "limit"}
            },
        }
    )


def limit(request: Request) -> int:
    try:
        result = int(request.query_params.get("limit", "50"))
        if not 1 <= result <= 100:
            raise ValueError
        return result
    except (TypeError, ValueError) as error:
        raise MealError("VALIDATION_ERROR", "Limit must be between 1 and 100.") from error


def cursor(request: Request, owner: str) -> dict[str, Any] | None:
    token = request.query_params.get("cursor")
    if not token:
        return None
    try:
        payload = signing.loads(token, salt=SALT, max_age=3600)
        if not isinstance(payload, dict) or payload.get("scope") != scope(request, owner):
            raise ValueError
        return payload
    except (signing.BadSignature, ValueError, TypeError) as error:
        raise MealError("VALIDATION_ERROR", "Invalid or expired cursor.") from error


def encode(request: Request, owner: str, **values: Any) -> str:
    return signing.dumps({"scope": scope(request, owner), **values}, salt=SALT, compress=True)


def page(
    query: QuerySet,
    request: Request,
    owner: str,
    field: str,
    serialize: Callable[[Any], dict[str, Any]],
) -> dict[str, Any]:
    size = limit(request)
    position = cursor(request, owner)
    if position:
        try:
            value = (
                int(position["position"]) if field == "number" else timestamp(position["position"])
            )
            row_id = uuid(position["id"])
        except (KeyError, ValueError, TypeError) as error:
            raise MealError("VALIDATION_ERROR", "Invalid cursor position.") from error
        query = query.filter(Q(**{field + "__lt": value}) | Q(**{field: value, "id__lt": row_id}))
    records = list(query.order_by("-" + field, "-id")[: size + 1])
    token = None
    if len(records) > size:
        last = records[size - 1]
        value = getattr(last, field)
        token = encode(
            request,
            owner,
            position=str(value) if field == "number" else value.isoformat(),
            id=str(last.id),
        )
    return {"items": [serialize(r) for r in records[:size]], "next_cursor": token}
