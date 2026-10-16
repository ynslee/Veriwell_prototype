from typing import cast

from django.contrib.auth.models import User as DjangoUser
from django.db.models import QuerySet
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from accounts.models import AccountProfile
from accounts.serializers import (
    AccountProfileSerializer,
    EmailTokenObtainPairSerializer,
    LogoutSerializer,
    RegistrationSerializer,
)


class RegistrationView(generics.GenericAPIView):
    serializer_class = RegistrationSerializer
    permission_classes = [AllowAny]
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "registration"

    def post(self, request: Request) -> Response:
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = serializer.save()
        return Response(
            AccountProfileSerializer(profile).data,
            status=status.HTTP_201_CREATED,
        )


class EmailTokenObtainPairView(TokenObtainPairView):
    serializer_class = EmailTokenObtainPairSerializer
    permission_classes = (AllowAny,)  # type: ignore[assignment]
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "login"


class RotatingTokenRefreshView(TokenRefreshView):
    permission_classes = (AllowAny,)  # type: ignore[assignment]
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "token_refresh"


class LogoutView(generics.GenericAPIView):
    serializer_class = LogoutSerializer
    permission_classes = [IsAuthenticated]
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "logout"

    def post(self, request: Request) -> Response:
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            refresh = RefreshToken(serializer.validated_data["refresh"])
            if str(refresh.get("user_id")) != str(request.user.pk):
                return Response(
                    {"detail": "The refresh token does not belong to this account."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            refresh.blacklist()
        except TokenError:
            return Response(
                {"detail": "The refresh token is invalid or expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class CurrentProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = AccountProfileSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self) -> AccountProfile:
        user = cast(DjangoUser, self.request.user)
        return get_object_or_404(AccountProfile, user_id=user.pk)

    def get_queryset(self) -> QuerySet[AccountProfile]:
        return AccountProfile.objects.select_related("user")
