"""Function-scoped clients/data and explicit PostgreSQL/RLS prerequisites."""

from contextlib import contextmanager
from importlib import import_module

import pytest
from django.apps import apps
from django.core.cache import cache
from django.db import connection, transaction
from rest_framework.test import APIClient

from tests.factories import AccountProfileFactory, UserFactory
from tests.helpers import authenticated_client


def pytest_configure(config):
    if config.getoption("nomigrations", default=False):
        raise pytest.UsageError("Backend integration tests require real PostgreSQL migrations.")


@pytest.fixture(scope="session")
def django_db_setup(django_db_setup, django_db_blocker):
    with django_db_blocker.unblock():
        if connection.vendor != "postgresql":
            raise pytest.UsageError("Backend tests require PostgreSQL; SQLite is not supported.")
        with connection.cursor() as cursor:
            cursor.execute("SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname=current_user")
            if cursor.fetchone() != (False, False):
                raise pytest.UsageError(
                    "Run pytest as veriwell_test (NOSUPERUSER NOBYPASSRLS), not the bootstrap role."
                )


@pytest.fixture(autouse=True)
def isolated_test_state():
    cache.clear()
    UserFactory.reset_sequence()
    yield
    cache.clear()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def client(api_client):
    """Keep the existing API suites' fixture name; health tests override it locally."""
    return api_client


@pytest.fixture
def profile_factory(db):
    return AccountProfileFactory


@pytest.fixture
def login_client(db):
    return authenticated_client


@pytest.fixture
def tenant_context(db):
    @contextmanager
    def scoped(profile):
        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT set_config('veriwell.user_id', %s, true)", [str(profile.public_id)]
                )
            yield

    return scoped


@pytest.fixture
def meal_reference_data(db):
    # Transaction tests flush the migration's reference rows between cases.
    class Editor:
        connection = connection

    import_module("meals.migrations.0002_reference_data").seed(apps, Editor())
