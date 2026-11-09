"""Import an official Fineli CSV ZIP as the local Fineli catalogue."""

import csv
from pathlib import Path
from zipfile import BadZipFile

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from meals.catalogue import persist_food
from meals.errors import MealError
from meals.models import FoodProvider
from meals.providers.fineli_bulk import FineliArchive
from meals.validation import timestamp


class Command(BaseCommand):
    help = "Validate/import an official Fineli ZIP; select local-only Fineli searches on success."

    def add_arguments(self, parser):
        parser.add_argument("archive", type=Path)
        parser.add_argument("--retrieved-at", required=True, help="RFC3339 archive download time.")
        parser.add_argument("--locale", choices=["fi", "sv", "en"], default="fi")
        parser.add_argument(
            "--dry-run", action="store_true", help="Validate all foods without writes."
        )

    def handle(self, *args, **options):
        try:
            retrieved_at = timestamp(options["retrieved_at"])
            archive = FineliArchive(options["archive"])
            # Complete validation before the first database write, including dry runs.
            items = list(archive.items(locale=options["locale"]))
            if not items:
                raise ValueError("Archive has no nutrient-bearing foods.")
            created = unchanged = 0
            started_at = timezone.now()
            if not options["dry_run"]:
                with transaction.atomic():
                    provider = FoodProvider.objects.select_for_update().get(slug="fineli")
                    for item in items:
                        record = persist_food(provider, item, retrieved_at=retrieved_at)
                        if record.created_at >= started_at:
                            created += 1
                        else:
                            unchanged += 1
                    provider.cache_policy = {**provider.cache_policy, "lookup_mode": "local"}
                    provider.save(update_fields=["cache_policy", "updated_at"])
            skipped = len(archive.foods) - len(items)
            self.stdout.write(
                self.style.SUCCESS(
                    f"Fineli {archive.release}: {len(items)} foods, "
                    f"{len(archive.components)} source components, "
                    f"{skipped} foods without nutrient rows skipped. "
                    + (
                        "Validation only; no changes."
                        if options["dry_run"]
                        else f"{created} revisions created, {unchanged} unchanged. "
                        "Fineli lookup: local."
                    )
                )
            )
        except FoodProvider.DoesNotExist as error:
            raise CommandError("Fineli provider missing; apply meal migrations first.") from error
        except (OSError, ValueError, BadZipFile, csv.Error, MealError) as error:
            raise CommandError(
                f"Fineli import failed; no partial import retained. {error}"
            ) from error
