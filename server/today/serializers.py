from decimal import Decimal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from rest_framework import serializers


class TodayQuerySerializer(serializers.Serializer):
    timezone = serializers.CharField(required=False, max_length=64)
    glucose_low_mg_dl = serializers.DecimalField(
        max_digits=8, decimal_places=3, min_value=Decimal("0.001"), required=False
    )
    glucose_high_mg_dl = serializers.DecimalField(
        max_digits=8, decimal_places=3, min_value=Decimal("0.001"), required=False
    )
    limit = serializers.IntegerField(min_value=1, max_value=50, default=10)

    def validate_timezone(self, value):
        try:
            ZoneInfo(value)
        except (ValueError, ZoneInfoNotFoundError) as error:
            raise serializers.ValidationError("Use a valid IANA timezone.") from error
        return value

    def validate(self, attrs):
        if set(self.initial_data) - set(self.fields):
            raise serializers.ValidationError("Unknown query parameter.")
        low, high = attrs.get("glucose_low_mg_dl"), attrs.get("glucose_high_mg_dl")
        if (low is None) != (high is None) or (low is not None and low >= high):
            raise serializers.ValidationError("Supply both glucose bounds, with low below high.")
        return attrs


class TodayPreferencesSerializer(serializers.Serializer):
    daily_carbohydrate_limit_g = serializers.DecimalField(
        max_digits=8, decimal_places=2, min_value=Decimal("0.01"), allow_null=True
    )

    def validate(self, attrs):
        if set(self.initial_data) - set(self.fields):
            raise serializers.ValidationError("Unknown preference.")
        return attrs


class TodayGlucoseWidgetSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["available", "target_unset"])
    reading_count = serializers.IntegerField(min_value=0)
    in_range_count = serializers.IntegerField(allow_null=True, min_value=0)
    percent = serializers.CharField(allow_null=True)
    low_mg_dl = serializers.CharField(allow_null=True)
    high_mg_dl = serializers.CharField(allow_null=True)


class TodayCarbohydrateWidgetSerializer(serializers.Serializer):
    completeness = serializers.ChoiceField(choices=["complete", "partial", "unavailable"])
    meal_count = serializers.IntegerField(min_value=0)
    missing_meal_count = serializers.IntegerField(min_value=0)
    total_grams = serializers.CharField(allow_null=True)
    known_grams = serializers.CharField()
    daily_upper_limit_grams = serializers.CharField(allow_null=True)
    percent = serializers.CharField(allow_null=True)
    estimated = serializers.BooleanField()


class TodayUnavailableWidgetSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["not_connected"])


class TodayWidgetsSerializer(serializers.Serializer):
    readings_in_range = TodayGlucoseWidgetSerializer()
    carbohydrate_intake = TodayCarbohydrateWidgetSerializer()
    activity = TodayUnavailableWidgetSerializer()
    insulin_intake = TodayUnavailableWidgetSerializer()


class TodayResponseSerializer(serializers.Serializer):
    date = serializers.DateField()
    timezone = serializers.CharField()
    as_of = serializers.DateTimeField()
    day_start = serializers.DateTimeField()
    day_end = serializers.DateTimeField()
    widgets = TodayWidgetsSerializer()
    recent_logs = serializers.ListField(
        child=serializers.DictField(), help_text="Bounded, newest-first glucose and meal entries."
    )
