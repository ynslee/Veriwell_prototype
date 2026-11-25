from rest_framework import serializers

from images.models import Image
from images.validation import validate_image


class ImageUploadSerializer(serializers.Serializer):
    file = serializers.FileField()

    def validate_file(self, value):
        return validate_image(value)


class UploadIdSerializer(serializers.Serializer):
    upload_id = serializers.UUIDField()


class ImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Image
        fields = ("id", "content_type", "size", "width", "height", "status", "created_at")
        read_only_fields = fields
