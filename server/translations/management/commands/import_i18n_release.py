import json
import sys
from pathlib import Path
from typing import Any

from django.core.management.base import BaseCommand, CommandError, CommandParser
from django.db import transaction

from translations.models import Release
from translations.serializers import ReleaseManifestSerializer
from translations.services import ReleaseManifestConflict, register_release


class Command(BaseCommand):
    help = "Import a release manifest from a file or stdin (-); support requires --supported."

    def add_arguments(self, parser: CommandParser) -> None:
        parser.add_argument("manifest")
        parser.add_argument("--supported", action="store_true")

    def handle(self, *args: Any, **options: Any) -> None:
        try:
            raw = (
                sys.stdin.read()
                if options["manifest"] == "-"
                else Path(options["manifest"]).read_text(encoding="utf-8")
            )
            data = json.loads(raw)
        except (OSError, ValueError) as error:
            raise CommandError("Cannot read release manifest.") from error
        serializer = ReleaseManifestSerializer(data=data)
        if not serializer.is_valid():
            raise CommandError(f"Invalid release manifest: {serializer.errors}")
        try:
            with transaction.atomic():
                release, _ = register_release(serializer.validated_data)
                if options["supported"]:
                    Release.objects.filter(pk=release.pk).update(supported=True)
                    release.supported = True
        except ReleaseManifestConflict as error:
            raise CommandError(str(error)) from error
        self.stdout.write(f"Release {release.pk} imported; supported={release.supported}.")
