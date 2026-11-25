from django.db import transaction
from django.urls import path

from images.views import ImageContentView, ImageDetailView, ImageUploadView

urlpatterns = [
    path("images", transaction.non_atomic_requests(ImageUploadView.as_view())),
    path("images/<uuid:image_id>", ImageDetailView.as_view()),
    path("images/<uuid:image_id>/content", ImageContentView.as_view()),
]
