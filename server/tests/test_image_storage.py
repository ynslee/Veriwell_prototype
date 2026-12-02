from io import BytesIO
from unittest.mock import Mock

import pytest
from botocore.exceptions import BotoCoreError, ClientError

from images.storage import ImageStorage, StorageUnavailable


@pytest.fixture
def s3(settings, monkeypatch):
    settings.IMAGE_STORAGE_BUCKET = "qa-private-images"
    settings.IMAGE_STORAGE_ENDPOINT_URL = "https://storage.example.test"
    settings.IMAGE_STORAGE_REGION = "eu-north-1"
    client = Mock()
    factory = Mock(return_value=client)
    monkeypatch.setattr("images.storage.boto3.client", factory)
    return client, factory


def test_storage_preserves_bytes_and_private_metadata_using_the_same_key(s3):
    client, factory = s3
    storage = ImageStorage()
    key = "images/owner-uuid/object-uuid"
    data = b"validated-image-bytes"
    storage.put(key, data, "image/png")
    client.put_object.assert_called_once_with(
        Bucket="qa-private-images",
        Key=key,
        Body=data,
        ContentType="image/png",
        CacheControl="private, no-store",
    )
    body = BytesIO(data)
    client.get_object.return_value = {"Body": body}
    assert storage.get(key) is body
    client.get_object.assert_called_once_with(Bucket="qa-private-images", Key=key)
    storage.delete(key)
    client.delete_object.assert_called_once_with(Bucket="qa-private-images", Key=key)
    assert factory.call_args.args == ("s3",)
    assert factory.call_args.kwargs["endpoint_url"] == "https://storage.example.test"


def test_copy_duplicates_inside_private_storage_without_reading_or_moving_source(s3):
    client, _ = s3
    ImageStorage().copy("images/owner/source", "images/owner/copy", "image/png")
    client.copy_object.assert_called_once_with(
        Bucket="qa-private-images",
        Key="images/owner/copy",
        CopySource={"Bucket": "qa-private-images", "Key": "images/owner/source"},
        MetadataDirective="REPLACE",
        ContentType="image/png",
        CacheControl="private, no-store",
    )
    client.get_object.assert_not_called()
    client.put_object.assert_not_called()
    client.delete_object.assert_not_called()


@pytest.mark.parametrize("operation", ["put", "get", "delete", "copy"])
@pytest.mark.parametrize("error_kind", ["client", "transport"])
def test_storage_errors_are_mapped_to_retryable_service_unavailable(s3, operation, error_kind):
    client, _ = s3
    storage = ImageStorage()
    error = (
        ClientError({"Error": {"Code": "NoSuchKey", "Message": "Unavailable"}}, operation)
        if error_kind == "client"
        else BotoCoreError()
    )
    getattr(client, f"{operation}_object").side_effect = error
    args = {
        "put": ("images/key", b"data", "image/jpeg"),
        "copy": ("images/source", "images/destination", "image/jpeg"),
    }.get(operation, ("images/key",))
    with pytest.raises(StorageUnavailable) as caught:
        getattr(storage, operation)(*args)
    assert caught.value.status_code == 503
    assert caught.value.api_code == "IMAGE_STORAGE_UNAVAILABLE"


def test_missing_bucket_fails_before_sdk_or_network_access(s3, settings):
    _, factory = s3
    settings.IMAGE_STORAGE_BUCKET = ""
    with pytest.raises(StorageUnavailable):
        ImageStorage()
    factory.assert_not_called()
