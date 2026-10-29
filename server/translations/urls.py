from django.urls import path

from translations.views import KeyUsageView, ReleaseManifestView, language_bundle

urlpatterns = [
    path("v1/translations/<str:lang>", language_bundle, name="translation-bundle"),
    path("v1/i18n/releases", ReleaseManifestView.as_view(), name="i18n-release"),
    path("v1/i18n/keys", KeyUsageView.as_view(), name="i18n-key-usage"),
]
