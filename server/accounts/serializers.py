from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.contrib.auth import authenticate, get_user_model, password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import AccountProfile

User = get_user_model()


class AccountProfileSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source="public_id", read_only=True)
    email = serializers.EmailField(read_only=True)
    displayName = serializers.CharField(source="display_name", max_length=150)
    preferredGlucoseUnit = serializers.ChoiceField(
        source="preferred_glucose_unit",
        choices=AccountProfile.GlucoseUnit.choices,
    )

    class Meta:
        model = AccountProfile
        fields = (
            "id",
            "email",
            "displayName",
            "preferredGlucoseUnit",
            "timezone",
        )

    def validate_timezone(self, value: str) -> str:
        try:
            ZoneInfo(value)
        except (ValueError, ZoneInfoNotFoundError) as error:
            raise serializers.ValidationError("Enter a valid IANA timezone.") from error
        return value

    def validate(self, attrs: dict[str, object]) -> dict[str, object]:
        if "email" in self.initial_data:
            raise serializers.ValidationError({"email": "Email changes are not supported."})
        return attrs


# TODO(auth): Add email ownership verification when account verification
# becomes not an obstacle to dev.
class RegistrationSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=150)
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    displayName = serializers.CharField(max_length=150, trim_whitespace=True)

    def validate_email(self, value: str) -> str:
        normalized_email = value.strip().casefold()
        if AccountProfile.objects.filter(email=normalized_email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized_email

    def validate(self, attrs: dict[str, str]) -> dict[str, str]:
        candidate_user = User(username=attrs["email"], email=attrs["email"])
        try:
            password_validation.validate_password(attrs["password"], user=candidate_user)
        except DjangoValidationError as error:
            raise serializers.ValidationError({"password": error.messages}) from error
        return attrs

    def create(self, validated_data: dict[str, str]) -> AccountProfile:
        email = validated_data["email"]
        try:
            with transaction.atomic():
                with transaction.atomic():
                    user = User.objects.create_user(
                        username=email,
                        email=email,
                        password=validated_data["password"],
                    )
                    return AccountProfile.objects.create(
                        user=user,
                        email=email,
                        display_name=validated_data["displayName"],
                    )
        except IntegrityError as error:
            if (
                AccountProfile.objects.filter(email=email).exists()
                or User.objects.filter(username=email).exists()
            ):
                raise serializers.ValidationError(
                    {"email": "An account with this email already exists."}
                ) from error
            raise


class EmailTokenObtainPairSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=150)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    default_error_messages = {
        "no_active_account": "Unable to log in with the supplied credentials."
    }

    def validate(self, attrs: dict[str, str]) -> dict[str, str]:
        email = attrs["email"].strip().casefold()
        user = authenticate(
            request=self.context.get("request"),
            username=email,
            password=attrs["password"],
        )
        if user is None or not user.is_active:
            raise serializers.ValidationError(self.error_messages["no_active_account"])

        refresh = RefreshToken.for_user(user)
        return {"refresh": str(refresh), "access": str(refresh.access_token)}


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField(trim_whitespace=True)
