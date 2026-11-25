from io import BytesIO

import pytest
from PIL import Image as PillowImage
from rest_framework.exceptions import ValidationError

from images.uploads import BoundedImageUploadHandler, UploadTooLarge
from images.validation import validate_image
from tests.test_images import image_bytes


@pytest.mark.parametrize("actual_size", [0, 33])
def test_validator_bounds_its_read_and_ignores_claimed_file_size(settings, actual_size):
    settings.IMAGE_MAX_BYTES = 32

    class UntrustedUpload(BytesIO):
        size = 1
        reads = []

        def read(self, size=-1):
            self.reads.append(size)
            return super().read(size)

    upload = UntrustedUpload(b"x" * actual_size)
    with pytest.raises(ValidationError) as error:
        validate_image(upload)
    assert "file" in error.value.detail
    assert upload.reads == [33]


def test_validator_accepts_exact_bytes_and_pixels_but_rejects_one_pixel_over(settings):
    data = image_bytes(size=(32, 24))
    settings.IMAGE_MAX_BYTES = len(data)
    settings.IMAGE_MAX_PIXELS = 32 * 24
    validated = validate_image(BytesIO(data))
    assert validated.data == data
    assert (validated.width, validated.height) == (32, 24)
    settings.IMAGE_MAX_PIXELS -= 1
    with pytest.raises(ValidationError, match="pixel limit"):
        validate_image(BytesIO(data))


@pytest.mark.parametrize("pillow_limit", [400, 100])
def test_decompression_bomb_warning_and_error_are_validation_errors(
    settings, monkeypatch, pillow_limit
):
    data = image_bytes(size=(32, 24))
    settings.IMAGE_MAX_PIXELS = 1000
    monkeypatch.setattr(PillowImage, "MAX_IMAGE_PIXELS", pillow_limit)
    with pytest.raises(ValidationError, match="safely decoded"):
        validate_image(BytesIO(data))


def test_streaming_guard_counts_all_file_parts_without_content_length(settings):
    settings.IMAGE_MAX_BYTES = 10
    handler = BoundedImageUploadHandler(request=None)
    assert handler.receive_data_chunk(b"123456", 0) == b"123456"
    assert handler.file_complete(6) is None
    # A second file starts at zero, but shares the request's byte budget.
    assert handler.receive_data_chunk(b"7890", 0) == b"7890"
    with pytest.raises(UploadTooLarge):
        handler.receive_data_chunk(b"1", 4)
