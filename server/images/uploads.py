from django.conf import settings
from django.core.files.uploadhandler import FileUploadHandler
from rest_framework.exceptions import APIException


class UploadTooLarge(APIException):
    status_code = 413
    api_code = "IMAGE_TOO_LARGE"
    api_message = "Image upload exceeds the request byte limit."


class BoundedImageUploadHandler(FileUploadHandler):
    """Bound file bytes during multipart parsing, including requests without Content-Length."""

    def __init__(self, request):
        super().__init__(request)
        self.received = 0

    def receive_data_chunk(self, raw_data, start):
        self.received += len(raw_data)
        if self.received > settings.IMAGE_MAX_BYTES:
            raise UploadTooLarge()
        return raw_data

    def file_complete(self, file_size):
        return None
