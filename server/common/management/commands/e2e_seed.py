"""Reset only an explicitly enabled, isolated E2E database and seed synthetic data."""

import os
import re
from importlib import import_module

from django.apps import apps
from django.core.cache import cache
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction

from accounts.serializers import RegistrationSerializer
from glucose.models import Tag
from meals.catalogue import persist_food, private_item
from meals.models import CustomFood, FoodProvider
from meals.views import validate_custom

# Reference rows and Django's permission catalogue survive resets. All user data,
# JWT blacklists, search sessions and immutable snapshots are truncated together.
REFERENCE_TABLES = {
    "food_providers",
    "nutrient_components",
    "symptoms",
    "auth_permission",
    "django_content_type",
}


class Command(BaseCommand):
    help = "Reset and seed the dedicated E2E database. Never use on development or production data."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", required=True)
        parser.add_argument("--database-name", required=True)

    def handle(self, *args, **options):
        if (
            os.environ.get("APP_ENVIRONMENT") != "e2e"
            or os.environ.get("VERIWELL_E2E_ENABLED") != "1"
            or connection.vendor != "postgresql"
        ):
            raise CommandError("Reset requires APP_ENVIRONMENT=e2e and VERIWELL_E2E_ENABLED=1.")
        with connection.cursor() as cursor:
            cursor.execute("SELECT current_database()")
            database = cursor.fetchone()[0]
        if (
            not options["reset"]
            or database != options["database_name"]
            or not re.fullmatch(r"veriwell_e2e|test_veriwell_[a-z0-9_]+", database)
        ):
            raise CommandError("Reset refused: explicitly confirm the dedicated E2E database name.")
        password = os.environ.get("E2E_ACCOUNT_PASSWORD", "")
        if not password:
            raise CommandError("E2E_ACCOUNT_PASSWORD must contain a synthetic test password.")

        # Any invalid seed data rolls back the entire reset, including TRUNCATE.
        with transaction.atomic():
            tables = sorted(set(connection.introspection.django_table_names()) - REFERENCE_TABLES)
            names = ", ".join(connection.ops.quote_name(table) for table in tables)
            with connection.cursor() as cursor:
                # Keep user sequences increasing so an old JWT cannot identify a
                # freshly seeded account through a reused integer primary key.
                cursor.execute(f"TRUNCATE {names}")
            import_module("meals.migrations.0002_reference_data").seed(
                apps, connection.schema_editor()
            )
            FoodProvider.objects.exclude(slug="user-entered").update(enabled=False)
            provider = FoodProvider.objects.get(slug="user-entered")
            provider.enabled = True
            provider.save(update_fields=["enabled"])
            registration = RegistrationSerializer(
                data={
                    "email": "e2e@example.test",
                    "displayName": "E2E User",
                    "password": password,
                }
            )
            registration.is_valid(raise_exception=True)
            profile = registration.save()
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT set_config('veriwell.user_id', %s, true)", [str(profile.public_id)]
                )
            Tag.objects.create(user=profile, name="Morning walk", normalized_name="morning walk")
            food = {
                "name": "E2E oats",
                "basis_unit": "g",
                "preparation": "raw",
                "density_g_per_ml": None,
                "portions": [],
                "nutrients": [
                    {
                        "component_code": code,
                        "value_per_100": value,
                        "status": "known",
                        "missing_reason": None,
                        "original_label": None,
                    }
                    for code, value in (
                        ("CHOAVL", "30"),
                        ("PROT", "10"),
                        ("FAT", "5"),
                        ("ENERC", "900"),
                    )
                ],
            }
            validate_custom(food)
            record = persist_food(provider, private_item(food, "e2e-oats", 1), user=profile)
            CustomFood.objects.create(user=profile, food=record.food, updated_by=profile.public_id)
        cache.clear()
        self.stdout.write(
            self.style.SUCCESS("E2E reset complete: one account, one tag, one food; no logs.")
        )
