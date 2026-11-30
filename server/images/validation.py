"""Treat filenames, MIME headers, dimensions and size supplied by clients as untrusted."""

import hashlib
import warnings
from dataclasses import dataclass
from io import BytesIO

from django.conf import settings
from PIL import Image, ImageOps, UnidentifiedImageError
from pillow_heif import register_heif_opener
from rest_framework.exceptions import ValidationError

register_heif_opener(thumbnails=False)

FORMATS = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp", "HEIF": "image/heic"}


@dataclass(frozen=True)
class ValidatedImage:
    data: bytes
    content_type: str
    width: int
    height: int
    sha256: str


def validate_image(upload) -> ValidatedImage:
    # Read the actual bytes with a bound, rather than trusting UploadedFile.size.
    data = upload.read(settings.IMAGE_MAX_BYTES + 1)
    if not data or len(data) > settings.IMAGE_MAX_BYTES:
        raise ValidationError({"file": "Image is empty or exceeds the upload byte limit."})
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(data)) as image:
                content_type = FORMATS.get(image.format or "")
                if content_type is None:
                    raise ValidationError({"file": "Use JPEG, PNG, HEIC or WebP."})
                if image.width * image.height > settings.IMAGE_MAX_PIXELS:
                    raise ValidationError({"file": "Image exceeds the decoded pixel limit."})
                if getattr(image, "n_frames", 1) != 1:
                    raise ValidationError({"file": "Use a single still image."})
                image.verify()
            # verify() alone does not decode all pixels (notably JPEG).
            with Image.open(BytesIO(data)) as image:
                image.load()
                oriented = ImageOps.exif_transpose(image)
                width, height = oriented.size
                oriented.close()
    except (
        UnidentifiedImageError,
        OSError,
        ValueError,
        SyntaxError,
        Image.DecompressionBombWarning,
        Image.DecompressionBombError,
    ) as exc:
        raise ValidationError({"file": "Image is corrupt or cannot be safely decoded."}) from exc
    return ValidatedImage(data, content_type, width, height, hashlib.sha256(data).hexdigest())
