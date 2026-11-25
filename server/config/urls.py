"""Root URL configuration."""

from django.contrib import admin
from django.db import transaction
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.permissions import AllowAny

from common.views import live, ready

schema_view = transaction.non_atomic_requests(
    SpectacularAPIView.as_view(permission_classes=[AllowAny])
)
docs_view = transaction.non_atomic_requests(
    SpectacularSwaggerView.as_view(url_name="schema", permission_classes=[AllowAny])
)

urlpatterns = [
    path("healthz", live, name="healthz"),
    path("readyz", ready, name="readyz"),
    path("", include("translations.urls")),
    path("admin/", admin.site.urls),
    path("health/", include("common.urls")),
    path("api/v1/", include("accounts.urls")),
    path("api/v1/", include("glucose.urls")),
    path("api/v1/", include("meals.urls")),
    path("api/v1/", include("today.urls")),
    path("api/v1/", include("images.urls")),
    path(
        "api/schema/",
        schema_view,
        name="schema",
    ),
    path(
        "api/docs/",
        docs_view,
        name="swagger-ui",
    ),
]
