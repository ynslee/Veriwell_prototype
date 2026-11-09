import uuid
from pathlib import Path

import django.contrib.postgres.indexes
import django.db.models.deletion
from django.contrib.postgres.operations import TrigramExtension
from django.db import migrations, models

import glucose.fields


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        ("accounts", "0002_accountprofile_public_id"),
    ]

    operations = [
        TrigramExtension(),
        migrations.RunSQL(
            "CREATE TYPE meal_type AS ENUM ('breakfast','lunch','dinner','snack','other'); "
            "CREATE TYPE meal_cooking_method AS ENUM "
            "('raw','boiled','steamed','fried','baked','grilled','other','unknown'); "
            "CREATE TYPE meal_ingredient_origin AS ENUM "
            "('manual_search','barcode','llm_suggestion','custom')",
            reverse_sql=(
                "DROP TYPE meal_ingredient_origin; DROP TYPE meal_cooking_method; "
                "DROP TYPE meal_type"
            ),
        ),
        migrations.CreateModel(
            name="FoodProvider",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("slug", models.SlugField(max_length=80, unique=True)),
                ("name", models.CharField(max_length=160)),
                ("adapter_key", models.CharField(max_length=120)),
                ("enabled", models.BooleanField(default=False)),
                ("capabilities", models.JSONField(default=dict)),
                ("cache_policy", models.JSONField(default=dict)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "db_table": "food_providers",
            },
        ),
        migrations.CreateModel(
            name="NutrientComponent",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("code", models.CharField(max_length=64, unique=True)),
                ("name", models.CharField(max_length=160)),
                ("definition", models.TextField()),
                ("tag_system", models.CharField(max_length=64)),
                ("tag", models.CharField(max_length=64)),
                (
                    "unit",
                    models.CharField(
                        choices=[("g", "g"), ("mg", "mg"), ("ug", "ug"), ("kJ", "kJ")], max_length=8
                    ),
                ),
                ("dictionary_version", models.CharField(max_length=64)),
                ("core", models.BooleanField(default=False)),
                ("retired_at", models.DateTimeField(null=True)),
            ],
            options={
                "db_table": "nutrient_components",
            },
        ),
        migrations.CreateModel(
            name="Symptom",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("code", models.CharField(max_length=64, unique=True)),
                ("localized_labels", models.JSONField()),
                ("vocabulary_version", models.CharField(max_length=64)),
                ("retired_at", models.DateTimeField(null=True)),
            ],
            options={
                "db_table": "symptoms",
            },
        ),
        migrations.CreateModel(
            name="Food",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("provider_food_id", models.CharField(max_length=200)),
                ("name", models.CharField(max_length=240)),
                ("localized_names", models.JSONField(default=dict)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("deleted_at", models.DateTimeField(null=True)),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        null=True,
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
                (
                    "provider",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, to="meals.foodprovider"
                    ),
                ),
            ],
            options={
                "db_table": "foods",
            },
        ),
        migrations.CreateModel(
            name="CustomFood",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("updated_by", models.UUIDField()),
                ("revision", models.PositiveIntegerField(default=1)),
                ("deleted_at", models.DateTimeField(null=True)),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
                (
                    "food",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.CASCADE, to="meals.food"
                    ),
                ),
            ],
            options={
                "db_table": "custom_foods",
            },
        ),
        migrations.CreateModel(
            name="FoodDataset",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("dataset_key", models.CharField(max_length=120)),
                ("data_type", models.CharField(max_length=120)),
                ("version", models.CharField(max_length=160, null=True)),
                ("released_at", models.DateTimeField(null=True)),
                ("retrieved_at", models.DateTimeField()),
                ("licence_id", models.CharField(max_length=100)),
                ("licence_url", models.CharField(max_length=1000)),
                ("attribution_text", models.TextField()),
                ("licence_terms_sha256", models.CharField(max_length=64)),
                (
                    "provider",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, to="meals.foodprovider"
                    ),
                ),
            ],
            options={
                "db_table": "food_datasets",
            },
        ),
        migrations.CreateModel(
            name="FoodSearchSession",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("query_sha256", models.CharField(max_length=64)),
                ("items", models.JSONField(default=list)),
                ("partial", models.BooleanField(default=False)),
                ("provider_failures", models.JSONField(default=list)),
                ("expires_at", models.DateTimeField()),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
            ],
            options={
                "db_table": "food_search_sessions",
            },
        ),
        migrations.CreateModel(
            name="FoodSourceRecord",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("provider_food_id", models.CharField(max_length=200)),
                ("name", models.CharField(max_length=240)),
                ("retrieved_at", models.DateTimeField()),
                ("provider_modified_at", models.DateTimeField(null=True)),
                ("sealed_at", models.DateTimeField(null=True)),
                (
                    "basis_quantity",
                    models.DecimalField(decimal_places=8, default=100, max_digits=20),
                ),
                ("basis_unit", models.CharField(choices=[("g", "g"), ("ml", "ml")], max_length=2)),
                (
                    "density_g_per_ml",
                    models.DecimalField(decimal_places=8, max_digits=20, null=True),
                ),
                ("density_provenance", models.JSONField(null=True)),
                ("preparation", models.CharField(max_length=100, null=True)),
                ("raw_payload", models.JSONField()),
                ("raw_sha256", models.CharField(max_length=64)),
                ("component_catalogue_sha256", models.CharField(max_length=64, null=True)),
                ("mapping_version", models.CharField(max_length=100)),
                ("quality_flags", models.JSONField(default=list)),
                ("created_by", models.UUIDField(null=True)),
                (
                    "dataset",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, to="meals.fooddataset"
                    ),
                ),
                (
                    "food",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="source_records",
                        to="meals.food",
                    ),
                ),
            ],
            options={
                "db_table": "food_source_records",
            },
        ),
        migrations.CreateModel(
            name="FoodBarcode",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("gtin14", models.CharField(max_length=14)),
                ("original_code", models.CharField(max_length=14)),
                ("market", models.CharField(default="", max_length=2)),
                ("package_metadata", models.JSONField(default=dict)),
                (
                    "source_record",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE, to="meals.foodsourcerecord"
                    ),
                ),
            ],
            options={
                "db_table": "food_barcodes",
            },
        ),
        migrations.AddField(
            model_name="food",
            name="current_source_record",
            field=models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="+",
                to="meals.foodsourcerecord",
            ),
        ),
        migrations.CreateModel(
            name="Meal",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("current_revision", models.PositiveIntegerField(default=1)),
                ("logged_at", models.DateTimeField()),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("deleted_at", models.DateTimeField(null=True)),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
            ],
            options={
                "db_table": "meals",
            },
        ),
        migrations.CreateModel(
            name="MealAuditEvent",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "actor_kind",
                    models.CharField(
                        choices=[("user", "user"), ("service", "service")], max_length=16
                    ),
                ),
                ("actor_id", models.CharField(max_length=120)),
                ("action", models.CharField(max_length=32)),
                ("before_revision", models.PositiveIntegerField(null=True)),
                ("after_revision", models.PositiveIntegerField()),
                ("changed_paths", models.JSONField()),
                ("request_id", models.UUIDField()),
                (
                    "meal",
                    models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to="meals.meal"),
                ),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
            ],
            options={
                "db_table": "meal_audit_events",
            },
        ),
        migrations.CreateModel(
            name="MealIdempotencyKey",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("key_sha256", models.CharField(max_length=64)),
                ("request_sha256", models.CharField(max_length=64)),
                ("response_status", models.PositiveSmallIntegerField(default=201)),
                ("response_body", models.JSONField()),
                ("expires_at", models.DateTimeField()),
                (
                    "meal",
                    models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to="meals.meal"),
                ),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
            ],
            options={
                "db_table": "meal_idempotency_keys",
            },
        ),
        migrations.CreateModel(
            name="MealRevision",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("number", models.PositiveIntegerField()),
                ("sealed_at", models.DateTimeField(null=True)),
                ("name", models.CharField(max_length=160)),
                ("logged_at", models.DateTimeField()),
                ("timezone", models.CharField(max_length=64)),
                (
                    "meal_type",
                    glucose.fields.PostgreSQLEnumField(
                        choices=[
                            ("breakfast", "breakfast"),
                            ("lunch", "lunch"),
                            ("dinner", "dinner"),
                            ("snack", "snack"),
                            ("other", "other"),
                        ],
                        enum_type="meal_type",
                        max_length=16,
                    ),
                ),
                ("notes", models.TextField(null=True)),
                (
                    "symptoms_answer",
                    models.CharField(
                        choices=[
                            ("unanswered", "unanswered"),
                            ("none", "none"),
                            ("reported", "reported"),
                        ],
                        max_length=16,
                    ),
                ),
                ("analysis_name_reviews", models.JSONField(default=list)),
                (
                    "action",
                    models.CharField(
                        choices=[
                            ("created", "created"),
                            ("edited", "edited"),
                            ("deleted", "deleted"),
                        ],
                        max_length=16,
                    ),
                ),
                ("actor_id", models.UUIDField()),
                ("change_reason", models.CharField(max_length=500, null=True)),
                (
                    "meal",
                    models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to="meals.meal"),
                ),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
            ],
            options={
                "db_table": "meal_revisions",
            },
        ),
        migrations.CreateModel(
            name="MealIngredient",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("entry_id", models.UUIDField()),
                ("position", models.PositiveIntegerField()),
                ("name", models.CharField(max_length=240)),
                (
                    "cooking_method",
                    glucose.fields.PostgreSQLEnumField(
                        choices=[
                            ("raw", "raw"),
                            ("boiled", "boiled"),
                            ("steamed", "steamed"),
                            ("fried", "fried"),
                            ("baked", "baked"),
                            ("grilled", "grilled"),
                            ("other", "other"),
                            ("unknown", "unknown"),
                        ],
                        enum_type="meal_cooking_method",
                        max_length=32,
                    ),
                ),
                ("cooking_note", models.CharField(max_length=200, null=True)),
                (
                    "origin",
                    glucose.fields.PostgreSQLEnumField(
                        choices=[
                            ("manual_search", "manual_search"),
                            ("barcode", "barcode"),
                            ("llm_suggestion", "llm_suggestion"),
                            ("custom", "custom"),
                        ],
                        enum_type="meal_ingredient_origin",
                        max_length=24,
                    ),
                ),
                ("scanned_gtin", models.CharField(max_length=14, null=True)),
                ("suggestion_id", models.UUIDField(null=True)),
                ("source_snapshot", models.JSONField()),
                ("portion_snapshot", models.JSONField()),
                ("gi_snapshot", models.JSONField()),
                (
                    "food",
                    models.ForeignKey(
                        null=True, on_delete=django.db.models.deletion.SET_NULL, to="meals.food"
                    ),
                ),
                (
                    "source_record",
                    models.ForeignKey(
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        to="meals.foodsourcerecord",
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
                (
                    "revision",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE, to="meals.mealrevision"
                    ),
                ),
            ],
            options={
                "db_table": "meal_ingredients",
            },
        ),
        migrations.CreateModel(
            name="MealDerivation",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("algorithm_version", models.CharField(max_length=100)),
                ("algorithm_sha256", models.CharField(max_length=64)),
                ("decimal_policy", models.CharField(max_length=100)),
                ("input_snapshot_ids", models.JSONField()),
                ("outputs", models.JSONField()),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
                (
                    "revision",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.CASCADE, to="meals.mealrevision"
                    ),
                ),
            ],
            options={
                "db_table": "meal_derivations",
            },
        ),
        migrations.CreateModel(
            name="MealNutrientSnapshot",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("component_snapshot", models.JSONField()),
                ("value", models.DecimalField(decimal_places=8, max_digits=20, null=True)),
                ("known_subtotal", models.DecimalField(decimal_places=8, max_digits=20)),
                ("known_entries", models.PositiveIntegerField()),
                ("total_entries", models.PositiveIntegerField()),
                (
                    "completeness",
                    models.CharField(
                        choices=[
                            ("complete", "complete"),
                            ("partial", "partial"),
                            ("unavailable", "unavailable"),
                        ],
                        max_length=16,
                    ),
                ),
                ("estimated", models.BooleanField()),
                ("missing_entry_ids", models.JSONField(default=list)),
                ("calculation_version", models.CharField(max_length=64)),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
                (
                    "revision",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE, to="meals.mealrevision"
                    ),
                ),
                (
                    "component",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, to="meals.nutrientcomponent"
                    ),
                ),
            ],
            options={
                "db_table": "meal_nutrient_snapshots",
            },
        ),
        migrations.CreateModel(
            name="IngredientNutrientSnapshot",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("component_snapshot", models.JSONField()),
                ("per_100_value", models.DecimalField(decimal_places=8, max_digits=20, null=True)),
                ("value", models.DecimalField(decimal_places=8, max_digits=20, null=True)),
                ("status", models.CharField(max_length=24)),
                ("missing_reason", models.CharField(max_length=120, null=True)),
                ("provenance", models.JSONField()),
                ("calculation_version", models.CharField(max_length=64)),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
                (
                    "ingredient",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE, to="meals.mealingredient"
                    ),
                ),
                (
                    "component",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, to="meals.nutrientcomponent"
                    ),
                ),
            ],
            options={
                "db_table": "ingredient_nutrient_snapshots",
            },
        ),
        migrations.CreateModel(
            name="FoodNutrient",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("value", models.DecimalField(decimal_places=8, max_digits=20, null=True)),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("known", "known"),
                            ("estimated", "estimated"),
                            ("missing", "missing"),
                            ("not_applicable", "not_applicable"),
                            ("below_quantification", "below_quantification"),
                        ],
                        max_length=24,
                    ),
                ),
                ("missing_reason", models.CharField(max_length=120, null=True)),
                ("source_metadata", models.JSONField()),
                (
                    "source_record",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE, to="meals.foodsourcerecord"
                    ),
                ),
                (
                    "component",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, to="meals.nutrientcomponent"
                    ),
                ),
            ],
            options={
                "db_table": "food_nutrients",
            },
        ),
        migrations.CreateModel(
            name="NutritionDisplayPreference",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("show_macro_split", models.BooleanField(default=True)),
                ("show_gi", models.BooleanField(default=True)),
                ("show_ingredient_breakdown", models.BooleanField(default=True)),
                (
                    "energy_unit",
                    models.CharField(choices=[("kJ", "kJ"), ("kcal", "kcal")], max_length=4),
                ),
                ("revision", models.PositiveIntegerField(default=1)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
            ],
            options={
                "db_table": "nutrition_display_preferences",
            },
        ),
        migrations.CreateModel(
            name="NutritionDisplayComponent",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("position", models.PositiveIntegerField()),
                (
                    "component",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, to="meals.nutrientcomponent"
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
                (
                    "preference",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        to="meals.nutritiondisplaypreference",
                    ),
                ),
            ],
            options={
                "db_table": "nutrition_display_components",
            },
        ),
        migrations.CreateModel(
            name="PortionDefinition",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("code", models.CharField(max_length=100)),
                (
                    "kind",
                    models.CharField(
                        choices=[
                            ("household", "household"),
                            ("size", "size"),
                            ("package", "package"),
                            ("serving", "serving"),
                        ],
                        max_length=16,
                    ),
                ),
                ("label", models.CharField(max_length=160)),
                ("quantity", models.DecimalField(decimal_places=8, max_digits=20)),
                ("unit", models.CharField(max_length=32)),
                ("grams", models.DecimalField(decimal_places=8, max_digits=20, null=True)),
                ("millilitres", models.DecimalField(decimal_places=8, max_digits=20, null=True)),
                ("estimated", models.BooleanField()),
                ("provenance", models.JSONField()),
                (
                    "source_record",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE, to="meals.foodsourcerecord"
                    ),
                ),
            ],
            options={
                "db_table": "portion_definitions",
            },
        ),
        migrations.CreateModel(
            name="MealSymptom",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("label_snapshot", models.JSONField()),
                ("vocabulary_version", models.CharField(max_length=64)),
                (
                    "revision",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE, to="meals.mealrevision"
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(
                        db_column="user_id",
                        on_delete=django.db.models.deletion.CASCADE,
                        to="accounts.accountprofile",
                        to_field="public_id",
                    ),
                ),
                (
                    "symptom",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, to="meals.symptom"
                    ),
                ),
            ],
            options={
                "db_table": "meal_symptoms",
            },
        ),
        migrations.AddIndex(
            model_name="fooddataset",
            index=models.Index(
                fields=["provider", "dataset_key", "-retrieved_at"],
                name="food_dataset_provider_idx",
            ),
        ),
        migrations.AddIndex(
            model_name="foodsearchsession",
            index=models.Index(fields=["expires_at"], name="food_search_expiry_idx"),
        ),
        migrations.AddIndex(
            model_name="foodsourcerecord",
            index=models.Index(
                fields=["food", "-retrieved_at", "-id"], name="food_revision_lookup_idx"
            ),
        ),
        migrations.AddConstraint(
            model_name="foodsourcerecord",
            constraint=models.CheckConstraint(
                condition=models.Q(("basis_quantity", 100)), name="food_basis_100"
            ),
        ),
        migrations.AddConstraint(
            model_name="foodsourcerecord",
            constraint=models.CheckConstraint(
                condition=models.Q(("basis_unit__in", ["g", "ml"])), name="food_basis_unit_valid"
            ),
        ),
        migrations.AddConstraint(
            model_name="foodsourcerecord",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    ("density_g_per_ml__isnull", True), ("density_g_per_ml__gt", 0), _connector="OR"
                ),
                name="food_density_positive",
            ),
        ),
        migrations.AddIndex(
            model_name="foodbarcode",
            index=models.Index(fields=["gtin14", "market"], name="food_gtin_market_idx"),
        ),
        migrations.AddConstraint(
            model_name="foodbarcode",
            constraint=models.UniqueConstraint(
                fields=("source_record", "gtin14", "market"), name="barcode_revision_market_uniq"
            ),
        ),
        migrations.AddIndex(
            model_name="food",
            index=django.contrib.postgres.indexes.GinIndex(
                fields=["name"], name="food_name_trgm_idx", opclasses=["gin_trgm_ops"]
            ),
        ),
        migrations.AddIndex(
            model_name="food",
            index=models.Index(fields=["user", "-created_at", "-id"], name="food_owner_time_idx"),
        ),
        migrations.AddConstraint(
            model_name="food",
            constraint=models.UniqueConstraint(
                fields=("provider", "provider_food_id"), name="food_provider_identity_uniq"
            ),
        ),
        migrations.AddIndex(
            model_name="meal",
            index=models.Index(
                condition=models.Q(("deleted_at__isnull", True)),
                fields=["user", "-logged_at", "-id"],
                name="meal_user_time_idx",
            ),
        ),
        migrations.AddConstraint(
            model_name="meal",
            constraint=models.UniqueConstraint(fields=("user", "id"), name="meal_user_id_uniq"),
        ),
        migrations.AddIndex(
            model_name="mealauditevent",
            index=models.Index(fields=["user", "meal", "created_at"], name="meal_audit_tenant_idx"),
        ),
        migrations.AddIndex(
            model_name="mealidempotencykey",
            index=models.Index(fields=["expires_at"], name="meal_idempotency_expiry_idx"),
        ),
        migrations.AddConstraint(
            model_name="mealidempotencykey",
            constraint=models.UniqueConstraint(
                fields=("user", "key_sha256"), name="meal_idempotency_user_key"
            ),
        ),
        migrations.AddConstraint(
            model_name="mealrevision",
            constraint=models.UniqueConstraint(
                fields=("meal", "number"), name="meal_revision_uniq"
            ),
        ),
        migrations.AddConstraint(
            model_name="mealrevision",
            constraint=models.UniqueConstraint(fields=("user", "id"), name="meal_rev_user_id_uniq"),
        ),
        migrations.AddConstraint(
            model_name="mealrevision",
            constraint=models.UniqueConstraint(
                fields=("user", "meal", "number"), name="meal_rev_tenant_num_uniq"
            ),
        ),
        migrations.AddConstraint(
            model_name="mealrevision",
            constraint=models.CheckConstraint(
                condition=models.Q(("number__gte", 1)), name="meal_revision_positive"
            ),
        ),
        migrations.AddConstraint(
            model_name="mealingredient",
            constraint=models.UniqueConstraint(
                fields=("revision", "entry_id"), name="meal_entry_revision_uniq"
            ),
        ),
        migrations.AddConstraint(
            model_name="mealingredient",
            constraint=models.UniqueConstraint(
                fields=("revision", "position"), name="meal_entry_position_uniq"
            ),
        ),
        migrations.AddConstraint(
            model_name="mealingredient",
            constraint=models.UniqueConstraint(
                fields=("user", "id"), name="meal_entry_user_id_uniq"
            ),
        ),
        migrations.AddConstraint(
            model_name="mealingredient",
            constraint=models.UniqueConstraint(
                fields=("user", "revision", "id"), name="meal_entry_rev_user_id_uniq"
            ),
        ),
        migrations.AddConstraint(
            model_name="mealnutrientsnapshot",
            constraint=models.UniqueConstraint(
                fields=("revision", "component"), name="meal_component_uniq"
            ),
        ),
        migrations.AddConstraint(
            model_name="mealnutrientsnapshot",
            constraint=models.CheckConstraint(
                condition=models.Q(("known_entries__lte", models.F("total_entries"))),
                name="meal_nutrient_counts",
            ),
        ),
        migrations.AddConstraint(
            model_name="ingredientnutrientsnapshot",
            constraint=models.UniqueConstraint(
                fields=("ingredient", "component"), name="ingredient_component_uniq"
            ),
        ),
        migrations.AddConstraint(
            model_name="foodnutrient",
            constraint=models.UniqueConstraint(
                fields=("source_record", "component"), name="food_nutrient_component_uniq"
            ),
        ),
        migrations.AddConstraint(
            model_name="foodnutrient",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    models.Q(("status__in", ["known", "estimated"]), ("value__gte", 0)),
                    models.Q(
                        ("status__in", ["missing", "not_applicable", "below_quantification"]),
                        ("value__isnull", True),
                    ),
                    _connector="OR",
                ),
                name="food_nutrient_state_value",
            ),
        ),
        migrations.AddConstraint(
            model_name="nutritiondisplaypreference",
            constraint=models.UniqueConstraint(fields=("user",), name="nutrition_pref_user_uniq"),
        ),
        migrations.AddConstraint(
            model_name="nutritiondisplaypreference",
            constraint=models.UniqueConstraint(
                fields=("user", "id"), name="nutrition_pref_user_id_uniq"
            ),
        ),
        migrations.AddConstraint(
            model_name="nutritiondisplaycomponent",
            constraint=models.UniqueConstraint(
                fields=("preference", "component"), name="display_component_uniq"
            ),
        ),
        migrations.AddConstraint(
            model_name="nutritiondisplaycomponent",
            constraint=models.UniqueConstraint(
                fields=("preference", "position"), name="display_position_uniq"
            ),
        ),
        migrations.AddConstraint(
            model_name="portiondefinition",
            constraint=models.UniqueConstraint(
                fields=("source_record", "code"), name="portion_source_code_uniq"
            ),
        ),
        migrations.AddConstraint(
            model_name="portiondefinition",
            constraint=models.CheckConstraint(
                condition=models.Q(("quantity__gt", 0)), name="portion_quantity_positive"
            ),
        ),
        migrations.AddConstraint(
            model_name="portiondefinition",
            constraint=models.CheckConstraint(
                condition=models.Q(("grams__gt", 0), ("millilitres__gt", 0), _connector="OR"),
                name="portion_has_equivalence",
            ),
        ),
        migrations.AddConstraint(
            model_name="mealsymptom",
            constraint=models.UniqueConstraint(
                fields=("revision", "symptom"), name="meal_symptom_selection_uniq"
            ),
        ),
        migrations.RunSQL(
            Path(__file__).with_name("invariants.sql").read_text(),
            reverse_sql=Path(__file__).with_name("reverse_invariants.sql").read_text(),
        ),
    ]
