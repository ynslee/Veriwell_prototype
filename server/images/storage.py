"""Private object storage. No client-controlled keys, public ACLs or filesystem fallback."""

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError
from django.conf import settings
from rest_framework.exceptions import APIException


class StorageUnavailable(APIException):
    status_code = 503
    api_code = "IMAGE_STORAGE_UNAVAILABLE"
    api_message = "Image storage is temporarily unavailable. Please retry."


class ImageStorage:
    def __init__(self):
        if not settings.IMAGE_STORAGE_BUCKET:
            raise StorageUnavailable()
        self.bucket = settings.IMAGE_STORAGE_BUCKET
        self.client = boto3.client(
            "s3",
            endpoint_url=settings.IMAGE_STORAGE_ENDPOINT_URL or None,
            region_name=settings.IMAGE_STORAGE_REGION,
            config=Config(
                signature_version="s3v4",
                s3={"addressing_style": "path"},
                connect_timeout=5,
                read_timeout=30,
                retries={"max_attempts": 2, "mode": "standard"},
            ),
        )

    def put(self, key: str, data: bytes, content_type: str) -> None:
        try:
            self.client.put_object(
                Bucket=self.bucket,
                Key=key,
                Body=data,
                ContentType=content_type,
                CacheControl="private, no-store",
            )
        except (BotoCoreError, ClientError) as exc:
            raise StorageUnavailable() from exc

    def get(self, key: str):
        try:
            return self.client.get_object(Bucket=self.bucket, Key=key)["Body"]
        except (BotoCoreError, ClientError) as exc:
            raise StorageUnavailable() from exc

    def copy(self, source_key: str, destination_key: str, content_type: str) -> None:
        """Duplicate accepted bytes inside object storage; never move the source."""
        try:
            self.client.copy_object(
                Bucket=self.bucket,
                Key=destination_key,
                CopySource={"Bucket": self.bucket, "Key": source_key},
                MetadataDirective="REPLACE",
                ContentType=content_type,
                CacheControl="private, no-store",
            )
        except (BotoCoreError, ClientError) as exc:
            raise StorageUnavailable() from exc

    def delete(self, key: str) -> None:
        try:
            self.client.delete_object(Bucket=self.bucket, Key=key)
        except (BotoCoreError, ClientError) as exc:
            raise StorageUnavailable() from exc
