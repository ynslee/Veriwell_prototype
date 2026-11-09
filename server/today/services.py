"""Read the local calendar day from canonical glucose and current meal snapshots."""

from datetime import UTC, datetime, time, timedelta
from decimal import Decimal, localcontext
from zoneinfo import ZoneInfo

from django.db.models import Count, F, Q

from accounts.models import AccountProfile
from glucose.models import GlucoseEntry
from meals.catalogue import number
from meals.models import MealNutrientSnapshot, MealRevision
from meals.providers.base import iso


def overview(
    profile: AccountProfile,
    *,
    now: datetime,
    zone: str,
    low: Decimal | None,
    high: Decimal | None,
    limit: int,
) -> dict:
    local_date = now.astimezone(ZoneInfo(zone)).date()
    start = datetime.combine(local_date, time.min, ZoneInfo(zone)).astimezone(UTC)
    end = datetime.combine(local_date + timedelta(days=1), time.min, ZoneInfo(zone)).astimezone(UTC)
    readings = GlucoseEntry.objects.filter(
        user=profile, measured_at__gte=start, measured_at__lt=end, measured_at__lte=now
    )
    counts = readings.aggregate(
        total=Count("id"),
        in_range=Count("id", filter=Q(glucose_mg_dl__gte=low, glucose_mg_dl__lte=high))
        if low is not None and high is not None
        else Count("id", filter=Q(pk__isnull=True)),
    )
    revisions = MealRevision.objects.filter(
        user=profile,
        meal__deleted_at__isnull=True,
        number=F("meal__current_revision"),
        meal__logged_at__gte=start,
        meal__logged_at__lt=end,
        meal__logged_at__lte=now,
    )
    meal_count = revisions.count()
    carb_rows = list(
        MealNutrientSnapshot.objects.filter(
            revision__in=revisions, component__code="CHOAVL"
        ).values("revision__meal_id", "value", "known_subtotal", "completeness", "estimated")
    )
    complete_count = sum(row["completeness"] == "complete" for row in carb_rows)
    known = sum((row["known_subtotal"] for row in carb_rows), Decimal(0))
    total = known if complete_count == meal_count else None
    limit_g = profile.daily_carbohydrate_limit_g
    with localcontext() as context:
        context.prec = 50
        percent = (
            Decimal(counts["in_range"]) / counts["total"] * 100
            if counts["total"] and low is not None
            else None
        )
        carb_percent = total / limit_g * 100 if total is not None and limit_g else None
    carbs_by_meal = {str(row["revision__meal_id"]): row for row in carb_rows}
    logs = [
        {
            "kind": "glucose",
            "id": str(row.id),
            "occurred_at": iso(row.measured_at),
            "value": number(row.glucose_mg_dl),
            "unit": "mg/dL",
            "context": row.context,
        }
        for row in readings.order_by("-measured_at", "-id")[:limit]
    ]
    for revision in revisions.order_by("-logged_at", "-meal_id")[:limit]:
        carb = carbs_by_meal.get(str(revision.meal_id))
        logs.append(
            {
                "kind": "meal",
                "id": str(revision.meal_id),
                "occurred_at": iso(revision.logged_at),
                "name": revision.name,
                "meal_type": revision.meal_type,
                "carbohydrate_grams": number(carb["value"]) if carb else None,
                "known_carbohydrate_grams": number(carb["known_subtotal"]) if carb else "0",
                "completeness": carb["completeness"] if carb else "unavailable",
                "estimated": carb["estimated"] if carb else False,
            }
        )
    logs.sort(
        key=lambda row: (
            datetime.fromisoformat(row["occurred_at"].replace("Z", "+00:00")),
            row["kind"],
            row["id"],
        ),
        reverse=True,
    )
    return {
        "date": local_date.isoformat(),
        "timezone": zone,
        "as_of": iso(now),
        "day_start": iso(start),
        "day_end": iso(end),
        "widgets": {
            "readings_in_range": {
                "status": "available" if low is not None else "target_unset",
                "reading_count": counts["total"],
                "in_range_count": counts["in_range"] if low is not None else None,
                "percent": number(percent),
                "low_mg_dl": number(low),
                "high_mg_dl": number(high),
            },
            "carbohydrate_intake": {
                "completeness": "complete"
                if total is not None
                else "partial"
                if any(row["completeness"] in {"complete", "partial"} for row in carb_rows)
                else "unavailable",
                "meal_count": meal_count,
                "missing_meal_count": meal_count - complete_count,
                "total_grams": number(total),
                "known_grams": number(known),
                "daily_upper_limit_grams": number(limit_g),
                "percent": number(carb_percent),
                "estimated": any(row["estimated"] for row in carb_rows),
            },
            "activity": {"status": "not_connected"},
            "insulin_intake": {"status": "not_connected"},
        },
        "recent_logs": logs[:limit],
    }
