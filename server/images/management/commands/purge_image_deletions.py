from uuid import UUID

from django.core.management.base import BaseCommand

from accounts.models import AccountProfile
from images.services.meals import purge_image_deletions


class Command(BaseCommand):
    help = "Retry pending image erasures for one owner. Does not erase active images."

    def add_arguments(self, parser):
        parser.add_argument("--owner", required=True, type=UUID)

    def handle(self, *args, **options):
        owner = AccountProfile.objects.get(public_id=options["owner"])
        count = purge_image_deletions(owner)
        self.stdout.write(f"Purged {count} pending image objects.")
