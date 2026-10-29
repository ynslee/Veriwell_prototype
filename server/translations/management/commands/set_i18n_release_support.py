from typing import Any

from django.core.management.base import BaseCommand, CommandError, CommandParser

from translations.models import Release


class Command(BaseCommand):
    help = "Explicitly mark a registered release supported or unsupported."

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument("release_id")
        group = parser.add_mutually_exclusive_group(required=True)
        group.add_argument("--supported", action="store_true")
        group.add_argument("--unsupported", action="store_true")

    def handle(self, *args: Any, **options: Any) -> None:
        if not Release.objects.filter(pk=options["release_id"]).update(
            supported=options["supported"]
        ):
            raise CommandError("Release not found")
        self.stdout.write("Release support status updated.")
