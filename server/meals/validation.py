"""Validate wire objects before any catalogue or meal writes."""

import re
from datetime import UTC, datetime
from decimal import Decimal, InvalidOperation
from typing import Any, NoReturn
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from meals.errors import MealError

QUANTUM = Decimal("0.00000001")
DECIMAL = re.compile(r"^(0|[1-9][0-9]{0,11})(\.[0-9]{1,8})?$")


def reject(message: str) -> NoReturn:
    raise MealError("VALIDATION_ERROR", message)


def decimal(value: Any, *, positive: bool = False) -> Decimal:
    if not isinstance(value, str) or not DECIMAL.fullmatch(value):
        reject("Use a nonnegative decimal string with at most eight fractional digits.")
    result = Decimal(value)
    if positive and result <= 0:
        reject("Portion quantities must be positive.")
    return result


def source_decimal(value: Any) -> Decimal:
    try:
        if isinstance(value, bool):
            raise InvalidOperation
        result = Decimal(str(value))
        if not result.is_finite() or result < 0 or result >= Decimal("1000000000000"):
            raise InvalidOperation
        return result
    except (InvalidOperation, TypeError, ValueError) as error:
        raise MealError("INVALID_PROVIDER_PAYLOAD", "Invalid source nutrient value.") from error


def uuid(value: Any) -> str:
    try:
        if not isinstance(value, str):
            raise ValueError
        return str(UUID(value))
    except (ValueError, TypeError, AttributeError) as error:
        raise MealError("VALIDATION_ERROR", "Expected a UUID.") from error


def timestamp(value: Any) -> datetime:
    try:
        if not isinstance(value, str) or not re.search(r"(Z|[+-]\d\d:\d\d)$", value):
            raise ValueError
        result = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if result.utcoffset() is None:
            raise ValueError
        return result.astimezone(UTC)
    except (TypeError, ValueError, OverflowError) as error:
        raise MealError(
            "VALIDATION_ERROR", "Use an RFC3339 timestamp with a UTC offset."
        ) from error


def timezone_name(value: Any) -> str:
    try:
        if not isinstance(value, str) or len(value) > 64:
            raise ValueError
        ZoneInfo(value)
        return value
    except (ValueError, ZoneInfoNotFoundError) as error:
        raise MealError("VALIDATION_ERROR", "Unknown IANA timezone.") from error


def object_fields(value: Any, allowed: set[str], required: set[str] | None = None) -> dict:
    if not isinstance(value, dict) or set(value) - allowed or (required or set()) - set(value):
        reject("Unknown or missing request fields.")
    return value


def text(value: Any, limit: int, *, nullable: bool = False) -> str | None:
    if value is None and nullable:
        return None
    if not isinstance(value, str) or len(value) > limit or (not nullable and not value.strip()):
        reject(f"Expected text with at most {limit} characters.")
    return value.strip() if not nullable else value


def gtin(value: Any) -> str:
    if not isinstance(value, str) or not re.fullmatch(
        r"(?:[0-9]{8}|[0-9]{12}|[0-9]{13}|[0-9]{14})", value
    ):
        reject("GTIN must have 8, 12, 13 or 14 digits.")
    code = value.zfill(14)
    check = (10 - sum(int(n) * (3 if i % 2 == 0 else 1) for i, n in enumerate(code[:-1])) % 10) % 10
    if check != int(code[-1]):
        reject("Invalid GTIN check digit.")
    return code
