"""Synthetic identities only; health records are created through their HTTP APIs."""

import os
from datetime import UTC, datetime
from decimal import Decimal

import factory
from django.contrib.auth.models import User

from accounts.models import AccountProfile
from glucose.models import GlucoseEntry

TEST_PASSWORD = os.environ.get("TEST_ACCOUNT_PASSWORD", "A-long-unrelated-test-passphrase-724!")


class UserFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = User

    username = factory.Sequence(lambda number: f"test-user-{number}@example.test")
    email = factory.SelfAttribute("username")
    password = factory.django.Password(TEST_PASSWORD)


class AccountProfileFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = AccountProfile

    user = factory.SubFactory(UserFactory)
    email = factory.SelfAttribute("user.email")
    display_name = "Synthetic test user"
    timezone = "UTC"


class DeviceGlucoseEntryFactory(factory.django.DjangoModelFactory):
    """Trusted ingestion fixture. Supply user= and create inside tenant_context."""

    class Meta:
        model = GlucoseEntry

    glucose_mg_dl = Decimal("108.000")
    original_value = Decimal("6.00000")
    original_unit = "mmol/L"
    measured_at = datetime(2026, 11, 9, 8, tzinfo=UTC)
    context = "fasting"
    source = "device"
