"""Calendar-date limits for user-entered health records."""

from calendar import monthrange
from datetime import UTC, datetime

from django.utils import timezone


def log_date_too_old(value: datetime) -> bool:
    today = timezone.now().astimezone(UTC).date()
    year = today.year - 5
    day = min(today.day, monthrange(year, today.month)[1])
    return value.astimezone(UTC).date() < today.replace(year=year, day=day)
