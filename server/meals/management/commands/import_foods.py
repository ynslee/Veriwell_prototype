"""Import recorded official full-detail JSON without making network requests."""

import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from meals.catalogue import persist_food
from meals.errors import MealError
from meals.models import FoodProvider
from meals.providers.registry import adapter_for
from meals.validation import timestamp


class Command(BaseCommand):
    help = "Import provider full-detail JSON (object or array), preserving source revisions."

    def add_arguments(self, parser):
        parser.add_argument("provider")
        parser.add_argument("file", type=Path)
        parser.add_argument(
            "--retrieved-at", required=True, help="RFC3339 time the source payload was retrieved."
        )
        parser.add_argument("--locale", choices=["fi", "sv", "en"], default="fi")

    @transaction.atomic
    def handle(self, *args, **options):
        provider = FoodProvider.objects.filter(slug=options["provider"]).first()
        if provider is None:
            raise CommandError("Unknown provider.")
        path = options["file"]
        try:
            if path.stat().st_size > 5_000_000:
                raise ValueError("File too large")
            from decimal import Decimal

            payload = json.loads(path.read_text(), parse_float=Decimal)
            rows = payload if isinstance(payload, list) else [payload]
            if not 1 <= len(rows) <= 500:
                raise ValueError("Use 1–500 foods per import.")
            retrieved_at = timestamp(options["retrieved_at"])
            adapter = adapter_for(provider)
            for raw in rows:
                persist_food(
                    provider,
                    adapter.normalize(raw, locale=options["locale"]),
                    retrieved_at=retrieved_at,
                )
        except (OSError, ValueError, MealError) as error:
            raise CommandError("Import failed; no partial batch was retained.") from error
        self.stdout.write(self.style.SUCCESS(f"Imported {len(rows)} food revisions."))
