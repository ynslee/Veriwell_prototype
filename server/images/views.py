from django.conf import settings
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema
from rest_framework.generics import GenericAPIView
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response

from glucose.api import UserScopedAPIView
from images.models import Image
from images.serializers import ImageSerializer, ImageUploadSerializer, UploadIdSerializer
from images.services import upload_image
from images.storage import ImageStorage
from images.uploads import BoundedImageUploadHandler, UploadTooLarge


class ImageUploadView(GenericAPIView):
    serializer_class = ImageUploadSerializer
    parser_classes = [MultiPartParser]
    throttle_scope = "image_upload"

    @extend_schema(
        request={
            "multipart/form-data": {
                "type": "object",
                "required": ["file"],
                "properties": {"file": {"type": "string", "format": "binary"}},
            }
        },
        parameters=[
            OpenApiParameter(
                "Idempotency-Key",
                OpenApiTypes.UUID,
                OpenApiParameter.HEADER,
                required=True,
                description="Retain the same UUID and image bytes for retries.",
            )
        ],
        responses={201: ImageSerializer},
    )
    def post(self, request):
        # This is an early guard only; bytes and pixels are checked independently below.
        content_length = request.META.get("CONTENT_LENGTH", "")
        if content_length.isdigit() and int(content_length) > settings.IMAGE_MAX_BYTES + 65536:
            raise UploadTooLarge()
        identifier = UploadIdSerializer(data={"upload_id": request.headers.get("Idempotency-Key")})
        identifier.is_valid(raise_exception=True)
        request.upload_handlers.insert(0, BoundedImageUploadHandler(request))
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        image = upload_image(
            request.user.profile,
            identifier.validated_data["upload_id"],
            serializer.validated_data["file"],
        )
        response = Response(ImageSerializer(image).data, status=201)
        response["Location"] = f"/api/v1/images/{image.pk}"
        response["Cache-Control"] = "private, no-store"
        return response


class ImageDetailView(UserScopedAPIView):
    serializer_class = ImageSerializer

    def get(self, request, image_id):
        image = get_object_or_404(
            Image, id=image_id, owner=request.user.profile, deleted_at__isnull=True
        )
        response = Response(ImageSerializer(image).data)
        response["Cache-Control"] = "private, no-store"
        return response


class ImageContentView(UserScopedAPIView):
    serializer_class = ImageSerializer

    @extend_schema(responses={(200, "application/octet-stream"): bytes})
    def get(self, request, image_id):
        image = get_object_or_404(
            Image, id=image_id, owner=request.user.profile, deleted_at__isnull=True
        )
        response = FileResponse(
            ImageStorage().get(image.storage_key), content_type=image.content_type
        )
        response["Content-Length"] = str(image.size)
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        response["Content-Disposition"] = 'attachment; filename="image"'
        return response
