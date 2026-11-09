from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework.response import Response

from glucose.api import UserScopedAPIView
from meals.catalogue import number
from today.serializers import (
    TodayPreferencesSerializer,
    TodayQuerySerializer,
    TodayResponseSerializer,
)
from today.services import overview


def private_response(data):
    response = Response(data)
    response["Cache-Control"] = "private, no-store"
    return response


class TodayView(UserScopedAPIView):
    serializer_class = TodayResponseSerializer
    throttle_scope = "today_read"

    @extend_schema(parameters=[TodayQuerySerializer], responses=TodayResponseSerializer)
    def get(self, request):
        query = TodayQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        options = query.validated_data
        profile = request.user.profile
        # Validate the stored default through the same boundary as explicit input.
        zone = options.get("timezone", profile.timezone)
        TodayQuerySerializer().validate_timezone(zone)
        return private_response(
            overview(
                profile,
                now=timezone.now(),
                zone=zone,
                low=options.get("glucose_low_mg_dl"),
                high=options.get("glucose_high_mg_dl"),
                limit=options["limit"],
            )
        )


class TodayPreferencesView(UserScopedAPIView):
    serializer_class = TodayPreferencesSerializer
    throttle_scope = "today_read"

    def get(self, request):
        return private_response(
            {"daily_carbohydrate_limit_g": number(request.user.profile.daily_carbohydrate_limit_g)}
        )

    def patch(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = request.user.profile
        profile.daily_carbohydrate_limit_g = serializer.validated_data["daily_carbohydrate_limit_g"]
        profile.save(update_fields=["daily_carbohydrate_limit_g", "updated_at"])
        return private_response(
            {"daily_carbohydrate_limit_g": number(profile.daily_carbohydrate_limit_g)}
        )
