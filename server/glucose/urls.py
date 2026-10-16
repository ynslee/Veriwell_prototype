from django.urls import path

from glucose.views import (
    GlucoseEntryCollectionView,
    GlucoseEntryDetailView,
    TagCollectionView,
    TagDetailView,
    TagRestoreView,
)

app_name = "glucose"

urlpatterns = [
    path("tags", TagCollectionView.as_view(), name="tag-list-create"),
    path("tags/<uuid:tag_id>", TagDetailView.as_view(), name="tag-detail"),
    path("tags/<uuid:tag_id>/restore", TagRestoreView.as_view(), name="tag-restore"),
    path("glucose-entries", GlucoseEntryCollectionView.as_view(), name="entry-list-create"),
    path(
        "glucose-entries/<uuid:entry_id>",
        GlucoseEntryDetailView.as_view(),
        name="entry-detail",
    ),
]
