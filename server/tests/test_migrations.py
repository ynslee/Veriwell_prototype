"""Exercise the deployment schema from an empty, disposable PostgreSQL database."""

from uuid import uuid4

import pytest
from django.conf import settings
from django.db import connection, connections
from django.db.migrations.executor import MigrationExecutor
from psycopg import sql

pytestmark = pytest.mark.migrations


def test_migrations_create_tenant_protections_reference_data_and_runtime_grants(
    django_db_setup, django_db_blocker
):
    # This owns its database lifecycle; a per-test TestCase would reject the dynamic alias.
    with django_db_blocker.unblock():
        assert_migrations_in_empty_database()


def assert_migrations_in_empty_database():
    alias = "migration_check"
    database_name = f"test_veriwell_migrations_{uuid4().hex}"
    maintenance = connection.copy(alias="migration_maintenance")
    maintenance.settings_dict["NAME"] = "postgres"
    with maintenance.cursor() as cursor:
        cursor.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(database_name)))
    try:
        connections.databases[alias] = {**connection.settings_dict, "NAME": database_name}
        migrated = connections[alias]
        with migrated.cursor() as cursor:
            cursor.execute("SELECT to_regclass('public.django_migrations')")
            assert cursor.fetchone() == (None,)

        executor = MigrationExecutor(migrated)
        executor.migrate(executor.loader.graph.leaf_nodes())
        executor = MigrationExecutor(migrated)
        assert executor.migration_plan(executor.loader.graph.leaf_nodes()) == []

        with migrated.cursor() as cursor:
            cursor.execute("SELECT extname FROM pg_extension WHERE extname='pg_trgm'")
            assert cursor.fetchone() == ("pg_trgm",)
            cursor.execute(
                "SELECT typname FROM pg_type WHERE typname IN "
                "('glucose_context','glucose_source','meal_type',"
                "'meal_cooking_method','meal_ingredient_origin')"
            )
            assert len(cursor.fetchall()) == 5
            tables = (
                "glucose_entries",
                "tags",
                "glucose_entry_tags",
                "meals",
                "meal_revisions",
                "symptoms",
                "images",
                "image_analysis_jobs",
                "image_deletion_jobs",
                "image_analysis_results",
                "image_copy_reservations",
            )
            cursor.execute(
                "SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class "
                "WHERE relname = ANY(%s)",
                [list(tables)],
            )
            assert set(cursor.fetchall()) == {(table, True, True) for table in tables}
            cursor.execute(
                "SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND tgname IN "
                "('source_requires_seal','revision_requires_seal',"
                "'reject_history_mutation','parent_must_be_open')"
            )
            assert {row[0] for row in cursor.fetchall()} == {
                "source_requires_seal",
                "revision_requires_seal",
                "reject_history_mutation",
                "parent_must_be_open",
            }
            cursor.execute("SELECT enabled FROM food_providers WHERE slug='user-entered'")
            assert cursor.fetchone() == (True,)
            cursor.execute("SELECT code FROM nutrient_components WHERE code='CHOAVL'")
            assert cursor.fetchone() == ("CHOAVL",)
            cursor.execute("SELECT code FROM symptoms WHERE code='bloating'")
            assert cursor.fetchone() == ("bloating",)

            grants = settings.BASE_DIR / "postgres" / "grant-local-app-privileges.sql"
            cursor.execute(grants.read_text())
            cursor.execute(
                "SELECT has_table_privilege('veriwell_app','glucose_entries','INSERT'), "
                "has_table_privilege('veriwell_app','meal_revisions','UPDATE'), "
                "has_column_privilege('veriwell_app','meal_revisions','sealed_at','UPDATE'), "
                "has_table_privilege('veriwell_app','symptoms','INSERT')"
            )
            assert cursor.fetchone() == (True, False, True, True)
    finally:
        if alias in connections.databases:
            connections[alias].close()
            del connections[alias]
            del connections.databases[alias]
        try:
            with maintenance.cursor() as cursor:
                cursor.execute(sql.SQL("DROP DATABASE {}").format(sql.Identifier(database_name)))
        finally:
            maintenance.close()
