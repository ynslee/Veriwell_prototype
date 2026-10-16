from datetime import datetime
from typing import Any
from uuid import UUID

from django.core import signing
from django.db.models import Q, QuerySet
from rest_framework import serializers

CURSOR_SALT = "veriwell.glucose.pagination.v1"
DEFAULT_LIMIT = 50
MAX_LIMIT = 100


def parse_limit(raw_value: str | None) -> int:
    if raw_value is None:
        return DEFAULT_LIMIT
    try:
        limit = int(raw_value)
    except ValueError as error:
        raise serializers.ValidationError({"limit": "Enter an integer page size."}) from error
    if not 1 <= limit <= MAX_LIMIT:
        raise serializers.ValidationError({"limit": f"Enter a value from 1 to {MAX_LIMIT}."})
    return limit


def decode_cursor(cursor: str | None) -> dict[str, Any] | None:
    if not cursor:
        return None
    try:
        payload = signing.loads(cursor, salt=CURSOR_SALT)
    except signing.BadSignature as error:
        raise serializers.ValidationError({"cursor": "Invalid cursor."}) from error
    if not isinstance(payload, dict):
        raise serializers.ValidationError({"cursor": "Invalid cursor."})
    return payload


def encode_cursor(value: datetime, resource_id: UUID) -> str:
    return signing.dumps(
        {"position": value.isoformat(), "id": str(resource_id)},
        salt=CURSOR_SALT,
    )


def apply_cursor(
    queryset: QuerySet[Any],
    *,
    cursor: dict[str, Any] | None,
    position_field: str,
    descending: bool,
) -> QuerySet[Any]:
    if cursor is None:
        return queryset
    try:
        position = datetime.fromisoformat(cursor["position"])
        resource_id = UUID(cursor["id"])
    except (KeyError, TypeError, ValueError) as error:
        raise serializers.ValidationError({"cursor": "Invalid cursor."}) from error
    if position.tzinfo is None or position.utcoffset() is None:
        raise serializers.ValidationError({"cursor": "Invalid cursor."})
    comparison = "lt" if descending else "gt"
    return queryset.filter(
        Q(**{f"{position_field}__{comparison}": position})
        | Q(**{position_field: position, f"id__{comparison}": resource_id})
    )


def page_result(
    items: list[Any], *, limit: int, position_field: str
) -> tuple[list[Any], str | None]:
    has_more = len(items) > limit
    page = items[:limit]
    if not has_more or not page:
        return page, None
    last = page[-1]
    return page, encode_cursor(getattr(last, position_field), last.id)
