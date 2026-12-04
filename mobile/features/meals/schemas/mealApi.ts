/** Generated from server/meals/contract.json; deterministic phase only. */
import { z } from "zod";

export const ProviderSchema = z.object({
  slug: z.string(),
  name: z.string(),
  capabilities: z.object({
  search: z.boolean(),
  detail: z.boolean(),
  barcode: z.boolean(),
  bulk: z.boolean(),
}).strict(),
  enabled: z.boolean(),
}).passthrough();

export const ProviderListSchema = z.object({
  items: z.array(ProviderSchema),
}).passthrough();

export const ComponentSchema = z.object({
  code: z.string().max(64),
  name: z.string(),
  definition: z.string(),
  tag_system: z.string(),
  tag: z.string(),
  unit: z.enum(["g", "mg", "ug", "kJ"]),
  dictionary_version: z.string(),
}).passthrough();

export const ComponentListSchema = z.object({
  items: z.array(ComponentSchema),
}).passthrough();

export const UUIDSchema = z.string().uuid();

export const TimestampSchema = z.string().datetime({ offset: true });

export const Sha256Schema = z.string().regex(new RegExp("^[0-9a-f]{64}$"));

export const SourceTraceSchema = z.object({
  provider_slug: z.string().max(80),
  provider_food_id: z.string().max(200),
  dataset_key: z.string().max(120),
  data_type: z.string().max(120),
  dataset_version: z.union([z.string().max(160), z.null()]),
  retrieved_at: TimestampSchema,
  licence_id: z.string(),
  licence_url: z.string().url(),
  attribution_text: z.string(),
  licence_terms_sha256: Sha256Schema,
  mapping_version: z.string(),
  raw_payload_sha256: Sha256Schema,
  component_catalogue_sha256: z.union([Sha256Schema, z.null()]),
}).passthrough();

export const DecimalSchema = z.string().regex(new RegExp("^(0|[1-9][0-9]{0,11})(\\.[0-9]{1,8})?$"));

export const NutrientStatusSchema = z.enum(["known", "estimated", "missing", "not_applicable", "below_quantification"]);

export const SourceMetadataSchema = z.object({
  trace: SourceTraceSchema,
  original_value: z.union([z.string(), z.null()]),
  original_unit: z.union([z.string(), z.null()]),
  original_path: z.string(),
  original_basis_quantity: z.union([DecimalSchema, z.null()]),
  original_basis_unit: z.union([z.string(), z.null()]),
  derivation: z.record(z.string(), z.unknown()),
}).passthrough();

export const FoodNutrientSchema = z.object({
  component: ComponentSchema,
  value_per_100: z.union([DecimalSchema, z.null()]),
  status: NutrientStatusSchema,
  missing_reason: z.union([z.string(), z.null()]),
  source_metadata: SourceMetadataSchema,
}).passthrough().refine(value => { const record = value as Record<string, unknown>; return (z.enum(["known", "estimated"]).safeParse(record["status"]).success) ? (DecimalSchema.safeParse(record["value_per_100"]).success) : (z.null().safeParse(record["value_per_100"]).success && z.string().min(1).safeParse(record["missing_reason"]).success); });

export const PositiveDecimalSchema = DecimalSchema.refine(value => !new RegExp("^0(\\.0+)?$").test(value));

export const ConversionEvidenceSchema = z.object({
  kind: z.enum(["exact_unit", "provider", "app_default", "user"]),
  reference: z.string(),
  version: z.union([z.string(), z.null()]),
  retrieved_at: z.union([TimestampSchema, z.null()]),
  estimated: z.boolean(),
  density_g_per_ml: z.union([PositiveDecimalSchema, z.null()]),
  density_source: z.union([z.string(), z.null()]),
}).passthrough();

export const PortionDefinitionSchema = z.object({
  id: UUIDSchema,
  code: z.string(),
  kind: z.enum(["household", "size", "package", "serving"]),
  label: z.string(),
  quantity: PositiveDecimalSchema,
  unit: z.string(),
  grams: z.union([PositiveDecimalSchema, z.null()]),
  millilitres: z.union([PositiveDecimalSchema, z.null()]),
  estimated: z.boolean(),
  provenance: ConversionEvidenceSchema,
}).passthrough();

export const PackageSizeSchema = z.object({
  quantity: PositiveDecimalSchema,
  unit: z.string(),
  source: z.string(),
}).passthrough();

export const FoodCompletenessSchema = z.object({
  required_component_codes: z.array(z.string()),
  policy_version: z.string(),
  known_component_codes: z.array(z.string()),
  missing_component_codes: z.array(z.string()),
  estimated_component_codes: z.array(z.string()),
}).passthrough();

export const FoodSchema = z.object({
  id: UUIDSchema,
  source_record_id: UUIDSchema,
  name: z.string(),
  localized_names: z.record(z.string(), z.string()),
  source: SourceTraceSchema,
  basis_quantity: z.literal("100"),
  basis_unit: z.enum(["g", "ml"]),
  nutrients: z.array(FoodNutrientSchema),
  portions: z.array(PortionDefinitionSchema),
  gtin14s: z.array(z.string().regex(new RegExp("^[0-9]{14}$"))),
  package_size: z.union([PackageSizeSchema, z.null()]),
  density_g_per_ml: z.union([PositiveDecimalSchema, z.null()]),
  preparation: z.union([z.string(), z.null()]),
  quality_flags: z.array(z.string()),
  completeness: FoodCompletenessSchema,
  deleted_at: z.union([TimestampSchema, z.null()]),
}).passthrough();

export const ProviderFailureSchema = z.object({
  provider_slug: z.string(),
  code: z.enum(["timeout", "rate_limited", "unavailable", "invalid_payload", "licence_disabled"]),
  retryable: z.boolean(),
}).passthrough();

export const FoodPageSchema = z.object({
  items: z.array(FoodSchema),
  next_cursor: z.union([z.string(), z.null()]),
  partial: z.boolean(),
  provider_failures: z.array(ProviderFailureSchema),
}).passthrough();

export const BarcodeResultSchema = z.object({
  gtin14: z.string().regex(new RegExp("^[0-9]{14}$")),
  candidates: z.array(FoodSchema),
  partial: z.boolean(),
  provider_failures: z.array(ProviderFailureSchema),
}).passthrough();

export const CustomNutrientInputSchema = z.object({
  component_code: z.string(),
  value_per_100: z.union([DecimalSchema, z.null()]),
  status: z.enum(["known", "estimated", "missing", "not_applicable", "below_quantification"]),
  original_label: z.union([z.string(), z.null()]),
  missing_reason: z.union([z.string(), z.null()]),
}).strict();

export const CustomPortionInputSchema = z.object({
  code: z.string().max(100),
  kind: z.enum(["household", "size", "package", "serving"]),
  label: z.string().max(160),
  quantity: PositiveDecimalSchema,
  unit: z.string().max(32),
  grams: z.union([PositiveDecimalSchema, z.null()]),
  millilitres: z.union([PositiveDecimalSchema, z.null()]),
  estimated: z.boolean(),
}).strict();

export const CustomFoodWriteSchema = z.object({
  name: z.string().min(1).max(240),
  basis_unit: z.enum(["g", "ml"]),
  nutrients: z.array(CustomNutrientInputSchema).max(200),
  portions: z.array(CustomPortionInputSchema).max(50),
  density_g_per_ml: z.union([PositiveDecimalSchema, z.null()]),
  preparation: z.union([z.string().max(100), z.null()]),
}).strict();

export const CustomFoodPatchSchema = z.object({
  name: z.string().min(1).max(240).optional(),
  basis_unit: z.enum(["g", "ml"]).optional(),
  nutrients: z.array(CustomNutrientInputSchema).max(200).optional(),
  portions: z.array(CustomPortionInputSchema).max(50).optional(),
  density_g_per_ml: z.union([PositiveDecimalSchema, z.null()]).optional(),
  preparation: z.union([z.string().max(100), z.null()]).optional(),
}).strict().refine(value => Object.keys(value).length >= 1);

export const CustomFoodSchema = z.object({
  id: UUIDSchema,
  revision: z.number().finite().int().min(1),
  food: FoodSchema,
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
  deleted_at: z.union([TimestampSchema, z.null()]),
}).passthrough();

export const CustomFoodPageSchema = z.object({
  items: z.array(CustomFoodSchema),
  next_cursor: z.union([z.string(), z.null()]),
}).passthrough();

export const MealTypeSchema = z.enum(["breakfast", "lunch", "dinner", "snack", "other"]);

export const SymptomsAnswerSchema = z.enum(["unanswered", "none", "reported"]);

export const SymptomInputSchema = z.object({
  symptom_code: z.string(),
}).strict();

export const MeasuredPortionSchema = z.object({
  kind: z.literal("measured"),
  quantity: PositiveDecimalSchema,
  unit: z.enum(["g", "kg", "ml", "dl", "l"]),
}).strict();

export const DefinedPortionSchema = z.object({
  kind: z.literal("defined"),
  quantity: PositiveDecimalSchema,
  definition_id: UUIDSchema,
  measured_override: MeasuredPortionSchema.optional(),
}).strict();

export const PortionInputSchema = z.union([MeasuredPortionSchema, DefinedPortionSchema]);

export const CookingMethodSchema = z.enum(["raw", "boiled", "steamed", "fried", "baked", "grilled", "other", "unknown"]);

export const OriginSchema = z.enum(["manual_search", "barcode", "llm_suggestion", "custom"]);

export const GtinSchema = z.string().regex(new RegExp("^([0-9]{8}|[0-9]{12}|[0-9]{13}|[0-9]{14})$"));

export const IngredientInputSchema = z.object({
  entry_id: UUIDSchema,
  source_record_id: UUIDSchema,
  portion: PortionInputSchema,
  cooking_method: CookingMethodSchema,
  cooking_note: z.union([z.string().max(200), z.null()]),
  origin: OriginSchema,
  scanned_gtin: z.union([GtinSchema, z.null()]),
  suggestion_id: z.union([UUIDSchema, z.null()]),
}).strict();

export const DecisionSchema = z.enum(["accepted", "edited", "rejected"]);

export const SuggestionDecisionSchema = z.object({
  suggestion_id: UUIDSchema,
  decision: DecisionSchema,
  entry_id: z.union([UUIDSchema, z.null()]),
}).strict().refine(value => { const record = value as Record<string, unknown>; return (z.enum(["rejected"]).safeParse(record["decision"]).success) ? (z.null().safeParse(record["entry_id"]).success) : (UUIDSchema.safeParse(record["entry_id"]).success); });

export const AnalysisReviewSchema = z.object({
  analysis_id: UUIDSchema,
  name_decision: DecisionSchema,
  ingredient_decisions: z.array(SuggestionDecisionSchema).max(100),
}).strict();

export const MealCreateSchema = z.object({
  name: z.string().min(1).max(160),
  logged_at: TimestampSchema,
  timezone: z.string().max(64),
  meal_type: MealTypeSchema,
  notes: z.union([z.string().max(10000), z.null()]),
  symptoms_answer: SymptomsAnswerSchema,
  symptoms: z.array(SymptomInputSchema).max(50).refine(values => new Set(values.map(value => JSON.stringify(value))).size === values.length),
  ingredients: z.array(IngredientInputSchema).min(1).max(100),
  image_ids: z.array(UUIDSchema).max(10).refine(values => new Set(values.map(value => JSON.stringify(value))).size === values.length),
  analysis_reviews: z.array(AnalysisReviewSchema).max(0),
}).strict().refine(value => { const record = value as Record<string, unknown>; return (z.enum(["reported"]).safeParse(record["symptoms_answer"]).success) ? (z.array(z.unknown()).min(1).safeParse(record["symptoms"]).success) : (z.array(z.unknown()).max(0).safeParse(record["symptoms"]).success); });

export const ReuseIngredientSchema = z.object({
  entry_id: UUIDSchema,
  reuse_snapshot: z.literal(true),
}).strict();

export const IngredientPatchInputSchema = z.union([IngredientInputSchema, ReuseIngredientSchema]);

export const MealPatchSchema = z.object({
  name: z.string().min(1).max(160).optional(),
  logged_at: TimestampSchema.optional(),
  timezone: z.string().max(64).optional(),
  meal_type: MealTypeSchema.optional(),
  notes: z.union([z.string().max(10000), z.null()]).optional(),
  symptoms_answer: SymptomsAnswerSchema.optional(),
  symptoms: z.array(SymptomInputSchema).max(50).refine(values => new Set(values.map(value => JSON.stringify(value))).size === values.length).optional(),
  ingredients: z.array(IngredientPatchInputSchema).min(1).max(100).optional(),
  image_ids: z.array(UUIDSchema).max(10).refine(values => new Set(values.map(value => JSON.stringify(value))).size === values.length).optional(),
  analysis_reviews: z.array(AnalysisReviewSchema).max(0).optional(),
  change_reason: z.union([z.string().max(500), z.null()]).optional(),
}).strict().refine(value => Object.keys(value).length >= 1);

export const SymptomObservationSchema = z.object({
  symptom_code: z.string(),
  label_snapshot: z.record(z.string(), z.string()),
  vocabulary_version: z.string(),
}).passthrough();

export const PortionSnapshotSchema = z.object({
  input: PortionInputSchema,
  definition_snapshot: z.union([PortionDefinitionSchema, z.null()]),
  grams: z.union([PositiveDecimalSchema, z.null()]),
  millilitres: z.union([PositiveDecimalSchema, z.null()]),
  basis_unit: z.enum(["g", "ml"]),
  resolved_basis_quantity: PositiveDecimalSchema,
  estimated: z.boolean(),
  conversion: ConversionEvidenceSchema,
}).passthrough();

export const GIInputSchema = z.object({
  status: z.enum(["available", "unavailable"]),
  value: z.union([DecimalSchema, z.null()]),
  reference_scale: z.union([z.string(), z.null()]),
  preparation: z.union([z.string(), z.null()]),
  source: z.union([SourceTraceSchema, z.null()]),
  reason: z.union([z.string(), z.null()]),
}).passthrough().refine(value => { const record = value as Record<string, unknown>; return (z.enum(["available"]).safeParse(record["status"]).success) ? (DecimalSchema.safeParse(record["value"]).success && SourceTraceSchema.safeParse(record["source"]).success && z.literal("glucose_100").safeParse(record["reference_scale"]).success && z.null().safeParse(record["reason"]).success) : (z.null().safeParse(record["value"]).success && z.null().safeParse(record["source"]).success && z.string().min(1).safeParse(record["reason"]).success); });

export const IngredientNutrientSnapshotSchema = z.object({
  id: UUIDSchema,
  component: ComponentSchema,
  per_100_value: z.union([DecimalSchema, z.null()]),
  value: z.union([DecimalSchema, z.null()]),
  status: NutrientStatusSchema,
  missing_reason: z.union([z.string(), z.null()]),
  provenance: SourceMetadataSchema,
  calculation_version: z.string(),
}).passthrough().refine(value => { const record = value as Record<string, unknown>; return (z.enum(["known", "estimated"]).safeParse(record["status"]).success) ? (DecimalSchema.safeParse(record["value"]).success && DecimalSchema.safeParse(record["per_100_value"]).success) : (z.null().safeParse(record["value"]).success && z.string().min(1).safeParse(record["missing_reason"]).success && z.null().safeParse(record["per_100_value"]).success); });

export const IngredientSnapshotSchema = z.object({
  id: UUIDSchema,
  entry_id: UUIDSchema,
  food_id: z.union([UUIDSchema, z.null()]),
  source_record_id: z.union([UUIDSchema, z.null()]),
  name: z.string(),
  cooking_method: CookingMethodSchema,
  cooking_note: z.union([z.string(), z.null()]),
  origin: OriginSchema,
  scanned_gtin: z.union([GtinSchema, z.null()]),
  suggestion_id: z.union([UUIDSchema, z.null()]),
  source: SourceTraceSchema,
  portion: PortionSnapshotSchema,
  gi_input: GIInputSchema,
  nutrients: z.array(IngredientNutrientSnapshotSchema),
}).passthrough();

export const AnalysisNameReviewSchema = z.object({
  analysis_id: UUIDSchema,
  decision: DecisionSchema,
  original_name: z.union([z.string(), z.null()]),
  confirmed_name: z.string(),
  actor_id: UUIDSchema,
  reviewed_at: TimestampSchema,
}).passthrough();

export const SuggestionReviewSchema = z.object({
  suggestion_id: UUIDSchema,
  analysis_id: UUIDSchema,
  decision: DecisionSchema,
  entry_id: z.union([UUIDSchema, z.null()]),
  actor_id: UUIDSchema,
  reviewed_at: TimestampSchema,
}).passthrough();

export const CompletenessSchema = z.enum(["complete", "partial", "unavailable"]);

export const NutrientTotalSchema = z.object({
  component: ComponentSchema,
  value: z.union([DecimalSchema, z.null()]),
  known_subtotal: DecimalSchema,
  known_entries: z.number().finite().int().min(0),
  total_entries: z.number().finite().int().min(1),
  completeness: CompletenessSchema,
  estimated: z.boolean(),
  missing_entry_ids: z.array(UUIDSchema),
  calculation_version: z.string(),
}).passthrough().refine(value => { const record = value as Record<string, unknown>; return (z.enum(["complete"]).safeParse(record["completeness"]).success) ? (DecimalSchema.safeParse(record["value"]).success) : (z.null().safeParse(record["value"]).success); });

export const EnergyDisplaySchema = z.object({
  value: z.union([DecimalSchema, z.null()]),
  known_subtotal: DecimalSchema,
  unit: z.enum(["kJ", "kcal"]),
  completeness: CompletenessSchema,
  estimated: z.boolean(),
  derived_from_component: z.literal("ENERC"),
  conversion_version: z.string(),
}).passthrough();

export const MacroItemSchema = z.object({
  component_code: z.enum(["CHOAVL", "PROT", "FAT"]),
  grams: z.union([DecimalSchema, z.null()]),
  known_subtotal_grams: DecimalSchema,
  percent: z.union([DecimalSchema, z.null()]),
}).passthrough();

export const MacroSplitSchema = z.object({
  items: z.array(MacroItemSchema).min(3).max(3),
  denominator_definition: z.string(),
  reason: z.union([z.string(), z.null()]),
  algorithm_version: z.string(),
  denominator_grams: z.union([DecimalSchema, z.null()]),
  percentage_basis: z.literal("weight"),
}).passthrough();

export const UnavailableGISchema = z.object({
  status: z.literal("unavailable"),
  value: z.null(),
  category: z.null(),
  reason: z.enum(["policy_disabled", "no_gi_source", "missing_gi", "missing_carbohydrate", "zero_carbohydrate", "incompatible_preparation"]),
  algorithm_version: z.string(),
  missing_entry_ids: z.array(UUIDSchema),
}).passthrough();

export const EstimatedGISchema = z.object({
  status: z.literal("estimated"),
  value: DecimalSchema,
  category: z.enum(["low", "moderate", "high"]),
  algorithm_version: z.string(),
  evidence_entry_ids: z.array(UUIDSchema),
  limitations: z.array(z.string()),
}).passthrough();

export const GISchema = z.union([UnavailableGISchema, EstimatedGISchema]);

export const DerivationSchema = z.object({
  algorithm_version: z.string(),
  algorithm_sha256: Sha256Schema,
  decimal_policy: z.string(),
  input_snapshot_ids: z.array(UUIDSchema),
}).passthrough();

export const NutritionSummarySchema = z.object({
  nutrients: z.array(NutrientTotalSchema),
  energy_display: EnergyDisplaySchema,
  macro_split: MacroSplitSchema,
  gi: GISchema,
  derivation: DerivationSchema,
  warnings: z.array(z.string()),
}).passthrough();

export const StoredImageAnalysisResultSchema = z.object({
  id: UUIDSchema,
  image_id: z.union([UUIDSchema, z.null()]),
  image_sha256: Sha256Schema,
  backend: z.string(),
  payload: z.record(z.string(), z.unknown()),
  status: z.enum(["current", "outdated"]),
  copied_from_id: z.union([UUIDSchema, z.null()]),
  created_at: TimestampSchema,
}).passthrough();

export const MealSchema = z.object({
  id: UUIDSchema,
  revision: z.number().finite().int().min(1),
  name: z.string(),
  logged_at: TimestampSchema,
  timezone: z.string(),
  meal_type: MealTypeSchema,
  notes: z.union([z.string(), z.null()]),
  symptoms_answer: SymptomsAnswerSchema,
  symptoms: z.array(SymptomObservationSchema),
  ingredients: z.array(IngredientSnapshotSchema),
  image_ids: z.array(UUIDSchema),
  analysis_name_reviews: z.array(AnalysisNameReviewSchema),
  suggestion_reviews: z.array(SuggestionReviewSchema),
  nutrition: NutritionSummarySchema,
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
  deleted_at: z.union([TimestampSchema, z.null()]),
  image_analysis_results: z.array(StoredImageAnalysisResultSchema).optional(),
}).passthrough();

export const MealPreviewSchema = z.object({
  input_hash: Sha256Schema,
  calculated_at: TimestampSchema,
  ingredients: z.array(IngredientSnapshotSchema),
  nutrition: NutritionSummarySchema,
}).passthrough();

export const MealPageSchema = z.object({
  items: z.array(MealSchema),
  next_cursor: z.union([z.string(), z.null()]),
}).passthrough();

export const MealRevisionSchema = z.object({
  meal: MealSchema,
  action: z.enum(["created", "edited", "deleted"]),
  actor_id: UUIDSchema,
  saved_at: TimestampSchema,
  change_reason: z.union([z.string(), z.null()]),
  changed_paths: z.array(z.string()),
}).passthrough();

export const MealRevisionPageSchema = z.object({
  items: z.array(MealRevisionSchema),
  next_cursor: z.union([z.string(), z.null()]),
}).passthrough();

export const SymptomSchema = z.object({
  code: z.string(),
  localized_labels: z.record(z.string(), z.string()),
  vocabulary_version: z.string(),
  retired_at: z.union([TimestampSchema, z.null()]),
}).passthrough();

export const SymptomListSchema = z.object({
  items: z.array(SymptomSchema),
}).passthrough();

export const SymptomWriteSchema = z.object({
  name: z.string().min(1).max(80),
}).strict();

export const DisplayPreferencesSchema = z.object({
  component_codes: z.array(z.string()).max(200).refine(values => new Set(values.map(value => JSON.stringify(value))).size === values.length),
  show_macro_split: z.boolean(),
  show_gi: z.boolean(),
  show_ingredient_breakdown: z.boolean(),
  energy_unit: z.enum(["kJ", "kcal"]),
  revision: z.number().finite().int().min(1),
  updated_at: z.union([TimestampSchema, z.null()]),
}).passthrough();

export const DisplayPreferencesWriteSchema = z.object({
  component_codes: z.array(z.string()).max(200).refine(values => new Set(values.map(value => JSON.stringify(value))).size === values.length),
  show_macro_split: z.boolean(),
  show_gi: z.boolean(),
  show_ingredient_breakdown: z.boolean(),
  energy_unit: z.enum(["kJ", "kcal"]),
}).strict();

export const ErrorSchema = z.object({
  error: z.object({
  code: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()),
}).strict(),
}).passthrough();
