from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from meals.models import FoodSearchSession, MealIdempotencyKey


class Command(BaseCommand):
    help = (
        "Delete expired meal search sessions and idempotency responses "
        "using a trusted maintenance role."
    )

    @transaction.atomic
    def handle(self, *args, **options):
        now = timezone.now()
        sessions, _ = FoodSearchSession.objects.filter(expires_at__lte=now).delete()
        keys, _ = MealIdempotencyKey.objects.filter(expires_at__lte=now).delete()
        self.stdout.write(f"Removed {sessions} expired sessions and {keys} expired replay records.")
