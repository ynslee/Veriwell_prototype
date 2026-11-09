"""Proposed Django ORM schema for an unregistered `meals` app.

Not runtime business logic. Apply constraints.sql in the generated migration too.
All JSON shapes are normative objects defined in ../openapi.yaml or model.md.
"""

import uuid

from django.contrib.postgres.indexes import GinIndex
from django.db import models
from django.db.models import Q
from glucose.fields import PostgreSQLEnumField


class UUIDRow(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True


class OwnedRow(UUIDRow):
    user = models.ForeignKey(
        "accounts.AccountProfile",
        to_field="public_id",
        db_column="user_id",
        on_delete=models.CASCADE,
    )

    class Meta:
        abstract = True


class FoodProvider(UUIDRow):
    slug = models.SlugField(max_length=80, unique=True)
    name = models.CharField(max_length=160)
    adapter_key = models.CharField(max_length=120)
    enabled = models.BooleanField(default=False)
    capabilities = models.JSONField(default=dict)  # search/detail/barcode/bulk
    cache_policy = models.JSONField(default=dict)  # TTLs and redistribution rights
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "food_providers"


class FoodDataset(UUIDRow):
    provider = models.ForeignKey(FoodProvider, on_delete=models.PROTECT)
    dataset_key = models.CharField(max_length=120)
    data_type = models.CharField(max_length=120)  # arbitrary provider-defined data
    version = models.CharField(max_length=160, null=True)
    released_at = models.DateTimeField(null=True)
    retrieved_at = models.DateTimeField()
    licence_id = models.CharField(max_length=100)
    licence_url = models.URLField(max_length=1000)
    attribution_text = models.TextField()
    licence_terms_sha256 = models.CharField(max_length=64)

    class Meta:
        db_table = "food_datasets"
        indexes = [
            models.Index(
                fields=["provider", "dataset_key", "-retrieved_at"],
                name="food_dataset_provider_idx",
            )
        ]


class Food(UUIDRow):
    user = models.ForeignKey(
        "accounts.AccountProfile",
        to_field="public_id",
        db_column="user_id",
        null=True,
        on_delete=models.CASCADE,
    )  # null=shared; non-null=private custom food
    provider = models.ForeignKey(FoodProvider, on_delete=models.PROTECT)
    provider_food_id = models.CharField(max_length=200)
    name = models.CharField(max_length=240)
    localized_names = models.JSONField(default=dict)
    current_source_record = models.ForeignKey(
        "FoodSourceRecord",
        null=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    updated_at = models.DateTimeField(auto_now=True)
    deleted_at = models.DateTimeField(null=True)

    class Meta:
        db_table = "foods"
        constraints = [
            models.UniqueConstraint(
                fields=["provider", "provider_food_id"], name="food_provider_identity_uniq"
            )
        ]
        indexes = [
            GinIndex(fields=["name"], opclasses=["gin_trgm_ops"], name="food_name_trgm_idx"),
            models.Index(fields=["user", "-created_at", "-id"], name="food_owner_time_idx"),
        ]


class FoodSourceRecord(UUIDRow):
    food = models.ForeignKey(Food, on_delete=models.CASCADE, related_name="source_records")
    dataset = models.ForeignKey(FoodDataset, on_delete=models.PROTECT)
    provider_food_id = models.CharField(max_length=200)
    name = models.CharField(max_length=240)
    retrieved_at = models.DateTimeField()
    provider_modified_at = models.DateTimeField(null=True)
    sealed_at = models.DateTimeField(null=True)  # required by deferred SQL check at commit
    basis_quantity = models.DecimalField(max_digits=20, decimal_places=8, default=100)
    basis_unit = models.CharField(max_length=2, choices=[("g", "g"), ("ml", "ml")])
    density_g_per_ml = models.DecimalField(max_digits=20, decimal_places=8, null=True)
    density_provenance = models.JSONField(null=True)
    preparation = models.CharField(max_length=100, null=True)
    raw_payload = models.JSONField()  # private for custom foods; never returned to mobile
    raw_sha256 = models.CharField(max_length=64)
    component_catalogue_sha256 = models.CharField(max_length=64, null=True)
    mapping_version = models.CharField(max_length=100)
    quality_flags = models.JSONField(default=list)
    created_by = models.UUIDField(null=True)  # custom-food actor, null for importer

    class Meta:
        db_table = "food_source_records"
        constraints = [
            models.CheckConstraint(condition=Q(basis_quantity=100), name="food_basis_100"),
            models.CheckConstraint(
                condition=Q(basis_unit__in=["g", "ml"]), name="food_basis_unit_valid"
            ),
            models.CheckConstraint(
                condition=Q(density_g_per_ml__isnull=True) | Q(density_g_per_ml__gt=0),
                name="food_density_positive",
            ),
        ]
        indexes = [
            models.Index(fields=["food", "-retrieved_at", "-id"], name="food_revision_lookup_idx")
        ]


class NutrientComponent(UUIDRow):
    code = models.CharField(max_length=64, unique=True)
    name = models.CharField(max_length=160)
    definition = models.TextField()
    tag_system = models.CharField(max_length=64)
    tag = models.CharField(max_length=64)
    unit = models.CharField(max_length=8, choices=[(v, v) for v in ["g", "mg", "ug", "kJ"]])
    dictionary_version = models.CharField(max_length=64)
    core = models.BooleanField(default=False)
    retired_at = models.DateTimeField(null=True)

    class Meta:
        db_table = "nutrient_components"


class FoodNutrient(UUIDRow):
    source_record = models.ForeignKey(FoodSourceRecord, on_delete=models.CASCADE)
    component = models.ForeignKey(NutrientComponent, on_delete=models.PROTECT)
    value = models.DecimalField(max_digits=20, decimal_places=8, null=True)
    status = models.CharField(
        max_length=24,
        choices=[
            (v, v)
            for v in ["known", "estimated", "missing", "not_applicable", "below_quantification"]
        ],
    )
    missing_reason = models.CharField(max_length=120, null=True)
    source_metadata = models.JSONField()  # original value/unit/path/basis/derivation/limits

    class Meta:
        db_table = "food_nutrients"
        constraints = [
            models.UniqueConstraint(
                fields=["source_record", "component"], name="food_nutrient_component_uniq"
            ),
            models.CheckConstraint(
                condition=(Q(status__in=["known", "estimated"]) & Q(value__gte=0))
                | (
                    Q(status__in=["missing", "not_applicable", "below_quantification"])
                    & Q(value__isnull=True)
                ),
                name="food_nutrient_state_value",
            ),
        ]


class PortionDefinition(UUIDRow):
    source_record = models.ForeignKey(FoodSourceRecord, on_delete=models.CASCADE)
    code = models.CharField(max_length=100)
    kind = models.CharField(
        max_length=16, choices=[(v, v) for v in ["household", "size", "package", "serving"]]
    )
    label = models.CharField(max_length=160)
    quantity = models.DecimalField(max_digits=20, decimal_places=8)
    unit = models.CharField(max_length=32)
    grams = models.DecimalField(max_digits=20, decimal_places=8, null=True)
    millilitres = models.DecimalField(max_digits=20, decimal_places=8, null=True)
    estimated = models.BooleanField()
    provenance = models.JSONField()  # provider / app-default / user, version, citation

    class Meta:
        db_table = "portion_definitions"
        constraints = [
            models.UniqueConstraint(
                fields=["source_record", "code"], name="portion_source_code_uniq"
            ),
            models.CheckConstraint(condition=Q(quantity__gt=0), name="portion_quantity_positive"),
            models.CheckConstraint(
                condition=Q(grams__gt=0) | Q(millilitres__gt=0), name="portion_has_equivalence"
            ),
        ]


class FoodBarcode(UUIDRow):
    source_record = models.ForeignKey(FoodSourceRecord, on_delete=models.CASCADE)
    gtin14 = models.CharField(max_length=14)
    original_code = models.CharField(max_length=14)
    market = models.CharField(max_length=2, default="")  # ISO country or unknown empty
    package_metadata = models.JSONField(default=dict)  # typed package size, not serving

    class Meta:
        db_table = "food_barcodes"
        constraints = [
            models.UniqueConstraint(
                fields=["source_record", "gtin14", "market"], name="barcode_revision_market_uniq"
            )
        ]
        indexes = [models.Index(fields=["gtin14", "market"], name="food_gtin_market_idx")]


class CustomFood(OwnedRow):
    food = models.OneToOneField(Food, on_delete=models.CASCADE)
    updated_at = models.DateTimeField(auto_now=True)
    updated_by = models.UUIDField()
    revision = models.PositiveIntegerField(default=1)
    deleted_at = models.DateTimeField(null=True)

    class Meta:
        db_table = "custom_foods"


class FoodGI(UUIDRow):
    source_record = models.OneToOneField(FoodSourceRecord, on_delete=models.CASCADE)
    value = models.DecimalField(max_digits=20, decimal_places=8)
    reference_scale = models.CharField(max_length=32, default="glucose_100")
    preparation = models.CharField(max_length=100)
    provenance = models.JSONField()  # independently licensed study/provider source snapshot

    class Meta:
        db_table = "food_gi"
        constraints = [
            models.CheckConstraint(condition=Q(value__gte=0), name="gi_nonnegative"),
            models.CheckConstraint(
                condition=Q(reference_scale="glucose_100"), name="gi_reference_scale"
            ),
        ]


class Meal(OwnedRow):
    current_revision = models.PositiveIntegerField(default=1)
    logged_at = models.DateTimeField()  # head projection for list index, matches revision
    updated_at = models.DateTimeField(auto_now=True)
    deleted_at = models.DateTimeField(null=True)

    class Meta:
        db_table = "meals"
        constraints = [models.UniqueConstraint(fields=["user", "id"], name="meal_user_id_uniq")]
        indexes = [
            models.Index(
                fields=["user", "-logged_at", "-id"],
                condition=Q(deleted_at__isnull=True),
                name="meal_user_time_idx",
            )
        ]


class MealRevision(OwnedRow):
    meal = models.ForeignKey(Meal, on_delete=models.CASCADE)
    number = models.PositiveIntegerField()
    sealed_at = models.DateTimeField(null=True)  # set once after child snapshot insertion
    name = models.CharField(max_length=160)
    logged_at = models.DateTimeField()
    timezone = models.CharField(max_length=64)
    meal_type = PostgreSQLEnumField(
        enum_type="meal_type",
        max_length=16,
        choices=[(v, v) for v in ["breakfast", "lunch", "dinner", "snack", "other"]],
    )
    notes = models.TextField(null=True)
    symptoms_answer = models.CharField(
        max_length=16, choices=[(v, v) for v in ["unanswered", "none", "reported"]]
    )
    analysis_name_reviews = models.JSONField(default=list)  # AnalysisNameReview[]
    action = models.CharField(
        max_length=16, choices=[(v, v) for v in ["created", "edited", "deleted"]]
    )
    actor_id = models.UUIDField()
    change_reason = models.CharField(max_length=500, null=True)

    class Meta:
        db_table = "meal_revisions"
        constraints = [
            models.UniqueConstraint(fields=["meal", "number"], name="meal_revision_uniq"),
            models.UniqueConstraint(fields=["user", "id"], name="meal_rev_user_id_uniq"),
            models.UniqueConstraint(
                fields=["user", "meal", "number"], name="meal_rev_tenant_num_uniq"
            ),
            models.CheckConstraint(condition=Q(number__gte=1), name="meal_revision_positive"),
        ]


class MealIngredient(OwnedRow):
    revision = models.ForeignKey(MealRevision, on_delete=models.CASCADE)
    entry_id = models.UUIDField()  # logical client-generated UUID, stable across revisions
    position = models.PositiveIntegerField()
    food = models.ForeignKey(Food, null=True, on_delete=models.SET_NULL)
    source_record = models.ForeignKey(FoodSourceRecord, null=True, on_delete=models.SET_NULL)
    name = models.CharField(max_length=240)
    cooking_method = PostgreSQLEnumField(
        enum_type="meal_cooking_method",
        max_length=32,
        choices=[
            (v, v)
            for v in ["raw", "boiled", "steamed", "fried", "baked", "grilled", "other", "unknown"]
        ],
    )
    cooking_note = models.CharField(max_length=200, null=True)
    origin = PostgreSQLEnumField(
        enum_type="meal_ingredient_origin",
        max_length=24,
        choices=[(v, v) for v in ["manual_search", "barcode", "llm_suggestion", "custom"]],
    )
    scanned_gtin = models.CharField(max_length=14, null=True)
    suggestion_id = models.UUIDField(null=True)  # frozen ID; FK in SQL overlay
    source_snapshot = models.JSONField()  # SourceTrace + original basis/name/preparation
    portion_snapshot = models.JSONField()  # PortionSnapshot
    gi_snapshot = models.JSONField()  # unavailable or independently sourced GI input

    class Meta:
        db_table = "meal_ingredients"
        constraints = [
            models.UniqueConstraint(
                fields=["revision", "entry_id"], name="meal_entry_revision_uniq"
            ),
            models.UniqueConstraint(
                fields=["revision", "position"], name="meal_entry_position_uniq"
            ),
            models.UniqueConstraint(fields=["user", "id"], name="meal_entry_user_id_uniq"),
            models.UniqueConstraint(
                fields=["user", "revision", "id"], name="meal_entry_rev_user_id_uniq"
            ),
        ]


class IngredientNutrientSnapshot(OwnedRow):
    ingredient = models.ForeignKey(MealIngredient, on_delete=models.CASCADE)
    component = models.ForeignKey(NutrientComponent, on_delete=models.PROTECT)
    component_snapshot = models.JSONField()  # code/unit/definition/dictionary_version
    per_100_value = models.DecimalField(max_digits=20, decimal_places=8, null=True)
    value = models.DecimalField(max_digits=20, decimal_places=8, null=True)
    status = models.CharField(max_length=24)
    missing_reason = models.CharField(max_length=120, null=True)
    provenance = models.JSONField()  # SourceTrace and source path, original value/unit/basis
    calculation_version = models.CharField(max_length=64)

    class Meta:
        db_table = "ingredient_nutrient_snapshots"
        constraints = [
            models.UniqueConstraint(
                fields=["ingredient", "component"], name="ingredient_component_uniq"
            )
        ]


class MealNutrientSnapshot(OwnedRow):
    revision = models.ForeignKey(MealRevision, on_delete=models.CASCADE)
    component = models.ForeignKey(NutrientComponent, on_delete=models.PROTECT)
    component_snapshot = models.JSONField()
    value = models.DecimalField(max_digits=20, decimal_places=8, null=True)
    known_subtotal = models.DecimalField(max_digits=20, decimal_places=8)
    known_entries = models.PositiveIntegerField()
    total_entries = models.PositiveIntegerField()
    completeness = models.CharField(
        max_length=16, choices=[(v, v) for v in ["complete", "partial", "unavailable"]]
    )
    estimated = models.BooleanField()
    missing_entry_ids = models.JSONField(default=list)
    calculation_version = models.CharField(max_length=64)

    class Meta:
        db_table = "meal_nutrient_snapshots"
        constraints = [
            models.UniqueConstraint(fields=["revision", "component"], name="meal_component_uniq"),
            models.CheckConstraint(
                condition=Q(known_entries__lte=models.F("total_entries")),
                name="meal_nutrient_counts",
            ),
        ]


class MealDerivation(OwnedRow):
    revision = models.OneToOneField(MealRevision, on_delete=models.CASCADE)
    algorithm_version = models.CharField(max_length=100)
    algorithm_sha256 = models.CharField(max_length=64)
    decimal_policy = models.CharField(max_length=100)
    input_snapshot_ids = models.JSONField()  # UUID[] of ingredient nutrient snapshots
    outputs = models.JSONField()  # NutritionSummary macro_split/gi/energy display conversion

    class Meta:
        db_table = "meal_derivations"


class MealImage(OwnedRow):
    status = models.CharField(
        max_length=16,
        choices=[
            (v, v)
            for v in ["pending", "validating", "ready", "rejected", "expired", "deleted", "purged"]
        ],
    )
    quarantine_key = models.CharField(max_length=500, null=True, unique=True)
    ready_key = models.CharField(max_length=500, null=True, unique=True)
    uploaded_version_id = models.CharField(max_length=200, null=True)
    ready_version_id = models.CharField(max_length=200, null=True)
    content_type = models.CharField(max_length=32)  # uploaded content type
    ready_content_type = models.CharField(max_length=32, null=True)
    expected_bytes = models.PositiveBigIntegerField()
    actual_bytes = models.PositiveBigIntegerField(null=True)
    uploaded_sha256 = models.CharField(max_length=44)  # base64
    ready_sha256 = models.CharField(max_length=44, null=True)
    width = models.PositiveIntegerField(null=True)
    height = models.PositiveIntegerField(null=True)
    upload_expires_at = models.DateTimeField()
    retention_expires_at = models.DateTimeField(null=True)
    confirmed_at = models.DateTimeField(null=True)
    updated_at = models.DateTimeField(auto_now=True)
    deleted_at = models.DateTimeField(null=True)
    purged_at = models.DateTimeField(null=True)
    error_code = models.CharField(max_length=100, null=True)

    class Meta:
        db_table = "meal_images"
        constraints = [
            models.UniqueConstraint(fields=["user", "id"], name="meal_image_user_id_uniq"),
            models.CheckConstraint(
                condition=Q(expected_bytes__gte=1) & Q(expected_bytes__lte=10485760),
                name="meal_image_size_limit",
            ),
        ]
        indexes = [
            models.Index(fields=["status", "retention_expires_at"], name="meal_image_retention_idx")
        ]


class MealRevisionImage(OwnedRow):
    revision = models.ForeignKey(MealRevision, on_delete=models.CASCADE)
    image = models.ForeignKey(MealImage, on_delete=models.CASCADE)

    class Meta:
        db_table = "meal_revision_images"
        constraints = [
            models.UniqueConstraint(fields=["revision", "image"], name="meal_image_link_uniq")
        ]


class MealAnalysis(OwnedRow):
    image = models.ForeignKey(MealImage, on_delete=models.CASCADE)
    image_version_id = models.CharField(max_length=200)
    image_sha256 = models.CharField(max_length=44)
    status = models.CharField(
        max_length=16,
        choices=[(v, v) for v in ["queued", "running", "succeeded", "failed", "cancelled"]],
    )
    llm_provider = models.CharField(max_length=120)
    requested_model = models.CharField(max_length=160)
    resolved_model_version = models.CharField(max_length=200, null=True)
    provider_request_id = models.CharField(max_length=200, null=True)
    prompt_version = models.CharField(max_length=100)
    prompt_sha256 = models.CharField(max_length=64)
    output_schema_version = models.CharField(max_length=100)
    suggested_name = models.CharField(max_length=160, null=True)
    name_confidence = models.DecimalField(max_digits=9, decimal_places=8, null=True)
    raw_result = models.JSONField(null=True)  # bounded, encrypted, never normal API output
    attempts = models.PositiveSmallIntegerField(default=0)
    lease_expires_at = models.DateTimeField(null=True)
    deadline_at = models.DateTimeField()
    started_at = models.DateTimeField(null=True)
    completed_at = models.DateTimeField(null=True)
    error_code = models.CharField(max_length=100, null=True)
    error_retryable = models.BooleanField(null=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "meal_analyses"
        constraints = [
            models.UniqueConstraint(fields=["user", "id"], name="analysis_user_id_uniq"),
            models.CheckConstraint(condition=Q(attempts__lte=3), name="analysis_attempts_limit"),
        ]
        indexes = [models.Index(fields=["status", "lease_expires_at"], name="analysis_claim_idx")]


class AnalysisSuggestion(OwnedRow):
    analysis = models.ForeignKey(MealAnalysis, on_delete=models.CASCADE)
    position = models.PositiveIntegerField()
    suggested_values = (
        models.JSONField()
    )  # immutable SuggestedValues; includes original text + estimates
    confidence = models.DecimalField(max_digits=9, decimal_places=8, null=True)
    quality_flags = models.JSONField(default=list)

    class Meta:
        db_table = "analysis_suggestions"
        constraints = [
            models.UniqueConstraint(
                fields=["analysis", "position"], name="suggestion_position_uniq"
            ),
            models.UniqueConstraint(fields=["user", "id"], name="suggestion_user_id_uniq"),
        ]


class SuggestionReview(OwnedRow):
    revision = models.ForeignKey(MealRevision, on_delete=models.CASCADE)
    suggestion = models.ForeignKey(AnalysisSuggestion, on_delete=models.CASCADE)
    ingredient = models.ForeignKey(MealIngredient, null=True, on_delete=models.CASCADE)
    decision = models.CharField(
        max_length=16, choices=[(v, v) for v in ["accepted", "edited", "rejected"]]
    )
    actor_id = models.UUIDField()

    class Meta:
        db_table = "suggestion_reviews"
        constraints = [
            models.UniqueConstraint(
                fields=["revision", "suggestion"], name="suggestion_review_uniq"
            ),
            models.CheckConstraint(
                condition=(Q(decision="rejected") & Q(ingredient__isnull=True))
                | (Q(decision__in=["accepted", "edited"]) & Q(ingredient__isnull=False)),
                name="review_entry_decision",
            ),
        ]


class Symptom(UUIDRow):
    code = models.CharField(max_length=64, unique=True)
    localized_labels = models.JSONField()
    vocabulary_version = models.CharField(max_length=64)
    retired_at = models.DateTimeField(null=True)

    class Meta:
        db_table = "symptoms"


class MealSymptom(OwnedRow):
    revision = models.ForeignKey(MealRevision, on_delete=models.CASCADE)
    symptom = models.ForeignKey(Symptom, on_delete=models.PROTECT)
    label_snapshot = models.JSONField()
    vocabulary_version = models.CharField(max_length=64)

    class Meta:
        db_table = "meal_symptoms"
        constraints = [
            models.UniqueConstraint(
                fields=["revision", "symptom"], name="meal_symptom_selection_uniq"
            ),
        ]


class NutritionDisplayPreference(OwnedRow):
    show_macro_split = models.BooleanField(default=True)
    show_gi = models.BooleanField(default=True)
    show_ingredient_breakdown = models.BooleanField(default=True)
    energy_unit = models.CharField(max_length=4, choices=[("kJ", "kJ"), ("kcal", "kcal")])
    revision = models.PositiveIntegerField(default=1)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "nutrition_display_preferences"
        constraints = [
            models.UniqueConstraint(fields=["user"], name="nutrition_pref_user_uniq"),
            models.UniqueConstraint(fields=["user", "id"], name="nutrition_pref_user_id_uniq"),
        ]


class NutritionDisplayComponent(OwnedRow):
    preference = models.ForeignKey(NutritionDisplayPreference, on_delete=models.CASCADE)
    component = models.ForeignKey(NutrientComponent, on_delete=models.PROTECT)
    position = models.PositiveIntegerField()

    class Meta:
        db_table = "nutrition_display_components"
        constraints = [
            models.UniqueConstraint(
                fields=["preference", "component"], name="display_component_uniq"
            ),
            models.UniqueConstraint(
                fields=["preference", "position"], name="display_position_uniq"
            ),
        ]


class MealAuditEvent(OwnedRow):
    meal = models.ForeignKey(Meal, on_delete=models.CASCADE)
    actor_kind = models.CharField(max_length=16, choices=[("user", "user"), ("service", "service")])
    actor_id = models.CharField(max_length=120)
    action = models.CharField(max_length=32)
    before_revision = models.PositiveIntegerField(null=True)
    after_revision = models.PositiveIntegerField()
    changed_paths = models.JSONField()  # field names only; values in revisions
    request_id = models.UUIDField()

    class Meta:
        db_table = "meal_audit_events"
        indexes = [
            models.Index(fields=["user", "meal", "created_at"], name="meal_audit_tenant_idx")
        ]


class MealIdempotencyKey(OwnedRow):
    key_sha256 = models.CharField(max_length=64)
    request_sha256 = models.CharField(max_length=64)
    meal = models.ForeignKey(Meal, on_delete=models.CASCADE)
    response_status = models.PositiveSmallIntegerField(default=201)
    response_body = models.JSONField()  # frozen creation response, not current meal head
    expires_at = models.DateTimeField()

    class Meta:
        db_table = "meal_idempotency_keys"
        constraints = [
            models.UniqueConstraint(fields=["user", "key_sha256"], name="meal_idempotency_user_key")
        ]
        indexes = [models.Index(fields=["expires_at"], name="meal_idempotency_expiry_idx")]
