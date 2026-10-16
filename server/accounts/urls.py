from django.urls import path

from accounts.views import (
    CurrentProfileView,
    EmailTokenObtainPairView,
    LogoutView,
    RegistrationView,
    RotatingTokenRefreshView,
)

app_name = "accounts"

urlpatterns = [
    path("auth/register/", RegistrationView.as_view(), name="register"),
    path("auth/token/", EmailTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("auth/token/refresh/", RotatingTokenRefreshView.as_view(), name="token_refresh"),
    path("auth/logout/", LogoutView.as_view(), name="logout"),
    path("me/", CurrentProfileView.as_view(), name="current_profile"),
]
