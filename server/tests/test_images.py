from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from threading import Barrier
from uuid import uuid4

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection, connections
from PIL import Image as PillowImage
from rest_framework.test import APIClient

from images.analysis import analyze
from images.models import AnalysisJob, Image
from images.services import owner_transaction
from images.storage import StorageUnavailable
from tests.helpers import account

pytestmark = pytest.mark.django_db(transaction=True)


def image_bytes(format="JPEG", *, color="red", size=(32, 24)):
    buffer = BytesIO()
    PillowImage.new("RGB", size, color).save(buffer, format=format)
    return buffer.getvalue()


def upload(client, data=None, *, key=None, **extra):
    return client.post(
        "/api/v1/images",
        {"file": SimpleUploadedFile("untrusted.txt", data or image_bytes(), "text/plain"), **extra},
        format="multipart",
        HTTP_IDEMPOTENCY_KEY=key or str(uuid4()),
    )


@pytest.fixture
def objects(monkeypatch):
    stored = {}

    class Storage:
        def put(self, key, data, content_type):
            # API requests must not hold an open DB transaction during storage I/O.
            assert not connection.in_atomic_block
            stored[key] = data

        def get(self, key):
            return BytesIO(stored[key])

        def delete(self, key):
            stored.pop(key, None)

    monkeypatch.setattr("images.services.ImageStorage", Storage)
    monkeypatch.setattr("images.views.ImageStorage", Storage)
    return stored


@pytest.mark.parametrize(
    ("format", "content_type"),
    [("JPEG", "image/jpeg"), ("PNG", "image/png"), ("WEBP", "image/webp"), ("HEIF", "image/heic")],
)
def test_upload_decodes_supported_formats_and_derives_metadata(objects, format, content_type):
    client, profile = account()
    data = image_bytes(format)
    response = upload(client, data, owner=str(uuid4()), width="9000", size="1")
    assert response.status_code == 201, response.data
    assert response.data["content_type"] == content_type
    assert response.data["size"] == len(data)
    assert (response.data["width"], response.data["height"]) == (32, 24)
    assert response.data["status"] == "uploaded"
    assert set(response.data) == {
        "id",
        "content_type",
        "size",
        "width",
        "height",
        "status",
        "created_at",
    }
    with owner_transaction(profile):
        image = Image.objects.get(pk=response.data["id"])
        assert image.owner == profile
        assert objects[image.storage_key] == data
        assert AnalysisJob.objects.filter(image=image).count() == 1
    assert client.get(response["Location"]).data == response.data
    content = client.get(f"{response['Location']}/content")
    assert content.status_code == 200
    assert b"".join(content.streaming_content) == data
    assert content["Cache-Control"] == "private, no-store"
    assert content["X-Content-Type-Options"] == "nosniff"


@pytest.mark.parametrize(
    "data", [b"not an image", b"<svg></svg>", image_bytes("GIF"), image_bytes()[:-25]]
)
def test_rejects_unsupported_or_corrupt_content_without_storing(objects, data):
    client, profile = account()
    response = upload(client, data)
    assert response.status_code == 422, response.data
    assert not objects
    with owner_transaction(profile):
        assert not Image.objects.exists()
        assert not AnalysisJob.objects.exists()


def test_rejects_empty_file_and_missing_file(objects):
    client, _ = account()
    for payload in ({}, {"file": SimpleUploadedFile("empty.jpg", b"", "image/jpeg")}):
        response = client.post(
            "/api/v1/images", payload, format="multipart", HTTP_IDEMPOTENCY_KEY=str(uuid4())
        )
        assert response.status_code == 422
    assert not objects


def test_enforces_actual_file_bytes_even_when_request_header_is_small(objects, settings):
    client, _ = account()
    settings.IMAGE_MAX_BYTES = 100
    response = upload(client)
    assert response.status_code == 413
    assert not objects


def test_enforces_pixel_limit_before_decoding(objects, settings):
    client, _ = account()
    settings.IMAGE_MAX_PIXELS = 100
    response = upload(client)
    assert response.status_code == 422
    assert not objects


def test_rejects_animated_images(objects):
    client, _ = account()
    buffer = BytesIO()
    PillowImage.new("RGB", (32, 24), "red").save(
        buffer,
        format="PNG",
        save_all=True,
        append_images=[PillowImage.new("RGB", (32, 24), "blue")],
    )
    assert upload(client, buffer.getvalue()).status_code == 422
    assert not objects


def test_unauthenticated_and_foreign_metadata_and_content_are_denied(objects):
    client, _ = account("first")
    other, _ = account("other")
    created = upload(client)
    assert upload(APIClient()).status_code == 401
    for path in (created["Location"], f"{created['Location']}/content"):
        assert APIClient().get(path).status_code == 401
        assert other.get(path).status_code == 404
    assert len(objects) == 1


def test_retry_returns_same_image_and_job_but_different_payload_conflicts(objects):
    client, profile = account()
    key = str(uuid4())
    first = upload(client, key=key)
    replay = upload(client, key=key)
    assert first.status_code == replay.status_code == 201
    assert first.data == replay.data
    assert upload(client, image_bytes(color="blue"), key=key).status_code == 409
    assert len(objects) == 1
    with owner_transaction(profile):
        assert Image.objects.count() == AnalysisJob.objects.count() == 1


def test_upload_ids_are_scoped_to_owner(objects):
    first, _ = account("first")
    second, _ = account("second")
    key = str(uuid4())
    one, two = upload(first, key=key), upload(second, key=key)
    assert one.status_code == two.status_code == 201
    assert one.data["id"] != two.data["id"]


def test_simultaneous_retries_create_one_image_and_remove_the_extra_object(objects, monkeypatch):
    from images.services import ImageStorage

    client, profile = account()
    key = str(uuid4())
    headers = client._credentials.copy()
    barrier = Barrier(2, timeout=15)
    original_put = ImageStorage.put

    def put(self, *args):
        original_put(self, *args)
        barrier.wait()

    monkeypatch.setattr(ImageStorage, "put", put)

    def send(_):
        thread_client = APIClient()
        thread_client.credentials(**headers)
        try:
            return upload(thread_client, key=key)
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = list(pool.map(send, range(2)))
    assert first.status_code == second.status_code == 201
    assert first.data == second.data
    assert len(objects) == 1
    with owner_transaction(profile):
        assert Image.objects.count() == AnalysisJob.objects.count() == 1


def test_exact_byte_limit_is_accepted(objects, settings):
    client, _ = account()
    data = image_bytes()
    settings.IMAGE_MAX_BYTES = len(data)
    assert upload(client, data).status_code == 201


def test_dimensions_account_for_exif_rotation(objects):
    client, _ = account()
    buffer = BytesIO()
    exif = PillowImage.Exif()
    exif[274] = 6
    PillowImage.new("RGB", (32, 24)).save(buffer, format="JPEG", exif=exif)
    response = upload(client, buffer.getvalue())
    assert response.status_code == 201
    assert (response.data["width"], response.data["height"]) == (24, 32)


@pytest.mark.parametrize("key", [None, "invalid"])
def test_requires_uuid_idempotency_key(objects, key):
    client, _ = account()
    headers = {} if key is None else {"HTTP_IDEMPOTENCY_KEY": key}
    response = client.post(
        "/api/v1/images",
        {"file": SimpleUploadedFile("a.jpg", image_bytes())},
        format="multipart",
        **headers,
    )
    assert response.status_code == 422
    assert not objects


def test_storage_failure_leaves_no_image_or_job(objects, monkeypatch):
    client, profile = account()

    def fail(*args):
        raise StorageUnavailable()

    monkeypatch.setattr("images.services.ImageStorage.put", fail)
    assert upload(client).status_code == 503
    with owner_transaction(profile):
        assert not Image.objects.exists()
        assert not AnalysisJob.objects.exists()


def test_job_failure_rolls_back_record_and_cleans_object(objects, monkeypatch):
    client, profile = account()

    def fail(*args, **kwargs):
        raise RuntimeError("Queue insert failed")

    monkeypatch.setattr("images.services.AnalysisJob.objects.create", fail)
    with pytest.raises(RuntimeError, match="Queue insert failed"):
        upload(client)
    assert not objects
    with owner_transaction(profile):
        assert not Image.objects.exists()


def test_rls_hides_images_and_jobs_without_owner_context(objects):
    client, profile = account()
    assert upload(client).status_code == 201
    with connection.cursor() as cursor:
        cursor.execute("SELECT count(*) FROM images")
        assert cursor.fetchone() == (0,)
        cursor.execute("SELECT count(*) FROM image_analysis_jobs")
        assert cursor.fetchone() == (0,)
    with owner_transaction(profile):
        assert Image.objects.count() == AnalysisJob.objects.count() == 1
        with pytest.raises(NotImplementedError):
            analyze(Image.objects.get())
