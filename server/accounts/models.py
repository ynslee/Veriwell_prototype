import uuid

from django.conf import settings
from django.db import models


class AccountProfile(models.Model):
    class GlucoseUnit(models.TextChoices):
        MMOL_L = "mmol/L", "mmol/L"
        MG_DL = "mg/dL", "mg/dL"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    public_id = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    email = models.EmailField(max_length=150, unique=True)
    display_name = models.CharField(max_length=150)
    preferred_glucose_unit = models.CharField(
        max_length=6,
        choices=GlucoseUnit.choices,
        default=GlucoseUnit.MMOL_L,
    )
    timezone = models.CharField(max_length=64, default="UTC")
    daily_carbohydrate_limit_g = models.DecimalField(
        max_digits=8, decimal_places=2, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(daily_carbohydrate_limit_g__isnull=True)
                | models.Q(daily_carbohydrate_limit_g__gt=0),
                name="account_carb_limit_positive",
            )
        ]

    def __str__(self) -> str:
        return self.email
