from botocore.exceptions import ClientError
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from images.storage import ImageStorage


class Command(BaseCommand):
    help = "Create the private image bucket for local development (not production provisioning)."

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Provision production buckets outside the application.")
        storage = ImageStorage()
        try:
            storage.client.head_bucket(Bucket=storage.bucket)
        except ClientError as exc:
            if exc.response["Error"]["Code"] not in {"404", "NoSuchBucket", "NotFound"}:
                raise
            configuration = {}
            if settings.IMAGE_STORAGE_REGION != "us-east-1":
                configuration["CreateBucketConfiguration"] = {
                    "LocationConstraint": settings.IMAGE_STORAGE_REGION
                }
            storage.client.create_bucket(Bucket=storage.bucket, **configuration)
        self.stdout.write("Private image storage initialized.")
