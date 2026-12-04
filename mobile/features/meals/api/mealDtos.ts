/** Wire declarations; deterministic runtime schemas derive from server/meals/contract.json.
 * Reserved image/analysis types have no installed endpoints. */
/** Decimal/UUID/time constraints require runtime validation when transport is implemented. */

export type UUIDDto = string;

/** RFC3339 with explicit UTC offset; server returns UTC. */
export type TimestampDto = string;

/** Exact nonnegative decimal; up to 12 integral and 8 fractional digits. No exponent/comma. */
export type DecimalDto = string;

export type PositiveDecimalDto = DecimalDto;

export type Sha256Dto = string;

/** Base64 encoding of the 32-byte SHA-256 checksum. */
export type ChecksumDto = string;

/** GTIN, check digit validated; retain leading zeroes. UPC-E is outside v1; scanner must expand to UPC-A. */
export type GtinDto = string;

export type MealTypeDto = "breakfast" | "lunch" | "dinner" | "snack" | "other";

export type CookingMethodDto = "raw" | "boiled" | "steamed" | "fried" | "baked" | "grilled" | "other" | "unknown";

export type OriginDto = "manual_search" | "barcode" | "llm_suggestion" | "custom";

export type NutrientStatusDto = "known" | "estimated" | "missing" | "not_applicable" | "below_quantification";

export type CompletenessDto = "complete" | "partial" | "unavailable";

export type DecisionDto = "accepted" | "edited" | "rejected";

export type SymptomsAnswerDto = "unanswered" | "none" | "reported";

export type SourceTraceDto = {
  provider_slug: string;
  provider_food_id: string;
  dataset_key: string;
  data_type: string;
  dataset_version: string | null;
  retrieved_at: TimestampDto;
  licence_id: string;
  licence_url: string;
  attribution_text: string;
  licence_terms_sha256: Sha256Dto;
  mapping_version: string;
  raw_payload_sha256: Sha256Dto;
  component_catalogue_sha256: Sha256Dto | null;
};

export type ComponentDto = {
  code: string;
  name: string;
  definition: string;
  tag_system: string;
  tag: string;
  unit: "g" | "mg" | "ug" | "kJ";
  dictionary_version: string;
};

export type SourceMetadataDto = {
  trace: SourceTraceDto;
  original_value: string | null;
  original_unit: string | null;
  original_path: string;
  original_basis_quantity: DecimalDto | null;
  original_basis_unit: string | null;
  derivation: Record<string, unknown>;
};

/** known/estimated require numeric value, other states require null; zero is known. Missing reasons required for null values. */
export type FoodNutrientDto = {
  component: ComponentDto;
  value_per_100: DecimalDto | null;
  status: NutrientStatusDto;
  missing_reason: string | null;
  source_metadata: SourceMetadataDto;
};

export type ConversionEvidenceDto = {
  kind: "exact_unit" | "provider" | "app_default" | "user";
  reference: string;
  version: string | null;
  retrieved_at: TimestampDto | null;
  estimated: boolean;
  density_g_per_ml: PositiveDecimalDto | null;
  density_source: string | null;
};

export type PortionDefinitionDto = {
  id: UUIDDto;
  code: string;
  kind: "household" | "size" | "package" | "serving";
  label: string;
  quantity: PositiveDecimalDto;
  unit: string;
  grams: PositiveDecimalDto | null;
  millilitres: PositiveDecimalDto | null;
  estimated: boolean;
  provenance: ConversionEvidenceDto;
};

export type MeasuredPortionDto = {
  kind: "measured";
  quantity: PositiveDecimalDto;
  unit: "g" | "kg" | "ml" | "dl" | "l";
};

/** Selected provider default; measured_override replaces the multiplied total for this entry while preserving the original definition. */
export type DefinedPortionDto = {
  kind: "defined";
  quantity: PositiveDecimalDto;
  definition_id: UUIDDto;
  measured_override?: MeasuredPortionDto;
};

export type PortionInputDto = (MeasuredPortionDto) | (DefinedPortionDto);

export type PortionSnapshotDto = {
  input: PortionInputDto;
  definition_snapshot: PortionDefinitionDto | null;
  grams: PositiveDecimalDto | null;
  millilitres: PositiveDecimalDto | null;
  basis_unit: "g" | "ml";
  resolved_basis_quantity: PositiveDecimalDto;
  estimated: boolean;
  conversion: ConversionEvidenceDto;
};

export type PackageSizeDto = {
  quantity: PositiveDecimalDto;
  unit: string;
  source: string;
};

export type FoodCompletenessDto = {
  required_component_codes: (string)[];
  policy_version: string;
  known_component_codes: (string)[];
  missing_component_codes: (string)[];
  estimated_component_codes: (string)[];
};

export type FoodDto = {
  id: UUIDDto;
  source_record_id: UUIDDto;
  name: string;
  localized_names: Record<string, string>;
  source: SourceTraceDto;
  basis_quantity: "100";
  basis_unit: "g" | "ml";
  nutrients: (FoodNutrientDto)[];
  portions: (PortionDefinitionDto)[];
  gtin14s: (string)[];
  package_size: PackageSizeDto | null;
  density_g_per_ml: PositiveDecimalDto | null;
  preparation: string | null;
  quality_flags: (string)[];
  completeness: FoodCompletenessDto;
  deleted_at: TimestampDto | null;
};

export type ProviderFailureDto = {
  provider_slug: string;
  code: "timeout" | "rate_limited" | "unavailable" | "invalid_payload" | "licence_disabled";
  retryable: boolean;
};

export type FoodPageDto = {
  items: (FoodDto)[];
  next_cursor: string | null;
  partial: boolean;
  provider_failures: (ProviderFailureDto)[];
};

/** Exact matches only; may contain multiple providers/markets. Empty successful result means unresolved, not provider outage. User chooses; do not silently combine candidates. */
export type BarcodeResultDto = {
  gtin14: string;
  candidates: (FoodDto)[];
  partial: boolean;
  provider_failures: (ProviderFailureDto)[];
};

export type ProviderDto = {
  slug: string;
  name: string;
  capabilities: {
  search: boolean;
  detail: boolean;
  barcode: boolean;
  bulk: boolean;
};
  enabled: boolean;
};

export type ProviderListDto = {
  items: (ProviderDto)[];
};

export type ComponentListDto = {
  items: (ComponentDto)[];
};

export type CustomNutrientInputDto = {
  component_code: string;
  value_per_100: DecimalDto | null;
  status: "known" | "estimated" | "missing" | "not_applicable" | "below_quantification";
  original_label: string | null;
  missing_reason: string | null;
};

export type CustomPortionInputDto = {
  code: string;
  kind: "household" | "size" | "package" | "serving";
  label: string;
  quantity: PositiveDecimalDto;
  unit: string;
  grams: PositiveDecimalDto | null;
  millilitres: PositiveDecimalDto | null;
  estimated: boolean;
};

/** User-scoped. Canonical units come from dictionary; basis is 100. Unspecified core components become missing. No user-provided GI. */
export type CustomFoodWriteDto = {
  name: string;
  basis_unit: "g" | "ml";
  nutrients: (CustomNutrientInputDto)[];
  portions: (CustomPortionInputDto)[];
  density_g_per_ml: PositiveDecimalDto | null;
  preparation: string | null;
};

export type CustomFoodPatchDto = {
  name?: string;
  basis_unit?: "g" | "ml";
  nutrients?: (CustomNutrientInputDto)[];
  portions?: (CustomPortionInputDto)[];
  density_g_per_ml?: PositiveDecimalDto | null;
  preparation?: string | null;
};

export type CustomFoodDto = {
  id: UUIDDto;
  revision: number;
  food: FoodDto;
  created_at: TimestampDto;
  updated_at: TimestampDto;
  deleted_at: TimestampDto | null;
};

export type CustomFoodPageDto = {
  items: (CustomFoodDto)[];
  next_cursor: string | null;
};

/** entry_id is client UUID stable across edits. Exact source revision must be visible and valid. Barcode origin requires verified GTIN/source match; LLM origin requires suggestion and review. Server creates provenance. */
export type IngredientInputDto = {
  entry_id: UUIDDto;
  source_record_id: UUIDDto;
  portion: PortionInputDto;
  cooking_method: CookingMethodDto;
  cooking_note: string | null;
  origin: OriginDto;
  scanned_gtin: GtinDto | null;
  suggestion_id: UUIDDto | null;
};

/** Only an entry in current meal revision. Copies frozen snapshot verbatim without requiring live food. */
export type ReuseIngredientDto = {
  entry_id: UUIDDto;
  reuse_snapshot: true;
};

export type IngredientPatchInputDto = (IngredientInputDto) | (ReuseIngredientDto);

/** Rejected => entry_id null; accepted/edited => final entry ID. Must cover every suggestion in analysis, without duplicate decisions. */
export type SuggestionDecisionDto = {
  suggestion_id: UUIDDto;
  decision: DecisionDto;
  entry_id: UUIDDto | null;
};

export type AnalysisReviewDto = {
  analysis_id: UUIDDto;
  name_decision: DecisionDto;
  ingredient_decisions: (SuggestionDecisionDto)[];
};

export type AnalysisNameReviewDto = {
  analysis_id: UUIDDto;
  decision: DecisionDto;
  original_name: string | null;
  confirmed_name: string;
  actor_id: UUIDDto;
  reviewed_at: TimestampDto;
};

export type SymptomInputDto = {
  symptom_code: string;
};

/** All values confirmed by user. None of the computed nutrient values/model metadata is writable. symptoms_answer=reported requires simple selected codes; other states require empty list. */
export type MealCreateDto = {
  name: string;
  logged_at: TimestampDto;
  timezone: string;
  meal_type: MealTypeDto;
  notes: string | null;
  symptoms_answer: SymptomsAnswerDto;
  symptoms: (SymptomInputDto)[];
  ingredients: (IngredientInputDto)[];
  image_ids: (UUIDDto)[];
  analysis_reviews: (AnalysisReviewDto)[];
};

/** Omitted fields copy current frozen revision. Supplied arrays replace arrays; retained suggestion provenance must be supplied/inherited consistently. Snapshot reuse explicit per entry. Server preserves all original suggestions. */
export type MealPatchDto = {
  name?: string;
  logged_at?: TimestampDto;
  timezone?: string;
  meal_type?: MealTypeDto;
  notes?: string | null;
  symptoms_answer?: SymptomsAnswerDto;
  symptoms?: (SymptomInputDto)[];
  ingredients?: (IngredientPatchInputDto)[];
  image_ids?: (UUIDDto)[];
  analysis_reviews?: (AnalysisReviewDto)[];
  change_reason?: string | null;
};

export type UnavailableGIDto = {
  status: "unavailable";
  value: null;
  category: null;
  reason: "policy_disabled" | "no_gi_source" | "missing_gi" | "missing_carbohydrate" | "zero_carbohydrate" | "incompatible_preparation";
  algorithm_version: string;
  missing_entry_ids: (UUIDDto)[];
};

/** Reserved for clinically reviewed future policy; initial release returns unavailable. */
export type EstimatedGIDto = {
  status: "estimated";
  value: DecimalDto;
  category: "low" | "moderate" | "high";
  algorithm_version: string;
  evidence_entry_ids: (UUIDDto)[];
  limitations: (string)[];
};

export type GIDto = (UnavailableGIDto) | (EstimatedGIDto);

/** Available requires value, glucose_100 reference scale and independently licensed source. Unavailable requires null value/source and explicit reason. */
export type GIInputDto = {
  status: "available" | "unavailable";
  value: DecimalDto | null;
  reference_scale: string | null;
  preparation: string | null;
  source: SourceTraceDto | null;
  reason: string | null;
};

export type IngredientNutrientSnapshotDto = {
  id: UUIDDto;
  component: ComponentDto;
  per_100_value: DecimalDto | null;
  value: DecimalDto | null;
  status: NutrientStatusDto;
  missing_reason: string | null;
  provenance: SourceMetadataDto;
  calculation_version: string;
};

export type IngredientSnapshotDto = {
  id: UUIDDto;
  entry_id: UUIDDto;
  food_id: UUIDDto | null;
  source_record_id: UUIDDto | null;
  name: string;
  cooking_method: CookingMethodDto;
  cooking_note: string | null;
  origin: OriginDto;
  scanned_gtin: GtinDto | null;
  suggestion_id: UUIDDto | null;
  source: SourceTraceDto;
  portion: PortionSnapshotDto;
  gi_input: GIInputDto;
  nutrients: (IngredientNutrientSnapshotDto)[];
};

export type NutrientTotalDto = {
  component: ComponentDto;
  value: DecimalDto | null;
  known_subtotal: DecimalDto;
  known_entries: number;
  total_entries: number;
  completeness: CompletenessDto;
  estimated: boolean;
  missing_entry_ids: (UUIDDto)[];
  calculation_version: string;
};

export type MacroItemDto = {
  component_code: "CHOAVL" | "PROT" | "FAT";
  grams: DecimalDto | null;
  known_subtotal_grams: DecimalDto;
  percent: DecimalDto | null;
};

/** macro-weight-v1: each macro grams / sum of CHOAVL, PROT and FAT grams * 100. Missing inputs/zero denominator => null percentages. */
export type MacroSplitDto = {
  items: (MacroItemDto)[];
  denominator_grams: DecimalDto | null;
  percentage_basis: "weight";
  denominator_definition: string;
  reason: string | null;
  algorithm_version: string;
};

export type DerivationDto = {
  algorithm_version: string;
  algorithm_sha256: Sha256Dto;
  decimal_policy: string;
  input_snapshot_ids: (UUIDDto)[];
};

export type EnergyDisplayDto = {
  value: DecimalDto | null;
  known_subtotal: DecimalDto;
  unit: "kJ" | "kcal";
  completeness: CompletenessDto;
  estimated: boolean;
  derived_from_component: "ENERC";
  conversion_version: string;
};

export type NutritionSummaryDto = {
  nutrients: (NutrientTotalDto)[];
  energy_display: EnergyDisplayDto;
  macro_split: MacroSplitDto;
  gi: GIDto;
  derivation: DerivationDto;
  warnings: (string)[];
};

export type SuggestionReviewDto = {
  suggestion_id: UUIDDto;
  analysis_id: UUIDDto;
  decision: DecisionDto;
  entry_id: UUIDDto | null;
  actor_id: UUIDDto;
  reviewed_at: TimestampDto;
};

export type SymptomObservationDto = {
  symptom_code: string;
  label_snapshot: Record<string, string>;
  vocabulary_version: string;
};

export type MealDto = {
  id: UUIDDto;
  revision: number;
  name: string;
  logged_at: TimestampDto;
  timezone: string;
  meal_type: MealTypeDto;
  notes: string | null;
  symptoms_answer: SymptomsAnswerDto;
  symptoms: (SymptomObservationDto)[];
  ingredients: (IngredientSnapshotDto)[];
  image_ids: (UUIDDto)[];
  image_analysis_results?: {
    id: UUIDDto;
    image_id: UUIDDto | null;
    image_sha256: Sha256Dto;
    backend: string;
    payload: Record<string, unknown>;
    status: "current" | "outdated";
    copied_from_id: UUIDDto | null;
    created_at: TimestampDto;
  }[];
  analysis_name_reviews: (AnalysisNameReviewDto)[];
  suggestion_reviews: (SuggestionReviewDto)[];
  nutrition: NutritionSummaryDto;
  created_at: TimestampDto;
  updated_at: TimestampDto;
  deleted_at: TimestampDto | null;
};

/** No persisted meal. Input hash covers canonical confirmed inputs and algorithm version, not generated snapshot IDs. Preview snapshot IDs are ephemeral. */
export type MealPreviewDto = {
  input_hash: Sha256Dto;
  calculated_at: TimestampDto;
  ingredients: (IngredientSnapshotDto)[];
  nutrition: NutritionSummaryDto;
};

export type MealPageDto = {
  items: (MealDto)[];
  next_cursor: string | null;
};

export type MealRevisionDto = {
  meal: MealDto;
  action: "created" | "edited" | "deleted";
  actor_id: UUIDDto;
  saved_at: TimestampDto;
  change_reason: string | null;
  changed_paths: (string)[];
};

export type MealRevisionPageDto = {
  items: (MealRevisionDto)[];
  next_cursor: string | null;
};

export type UploadRequestDto = {
  content_type: "image/jpeg" | "image/png";
  byte_length: number;
  checksum_sha256: ChecksumDto;
};

/** Secret URL. required_headers include signed Content-Type and x-amz-checksum-sha256; no bearer auth sent to S3. */
export type UploadGrantDto = {
  image_id: UUIDDto;
  upload_url: string;
  method: "PUT";
  required_headers: Record<string, string>;
  expires_at: TimestampDto;
  max_bytes: 10485760;
};

export type MealImageDto = {
  id: UUIDDto;
  status: "pending" | "validating" | "ready" | "rejected" | "expired" | "deleted" | "purged";
  content_type: "image/jpeg" | "image/png";
  ready_content_type: "image/jpeg" | null;
  byte_length: number | null;
  uploaded_checksum_sha256: ChecksumDto;
  ready_checksum_sha256: ChecksumDto | null;
  width: number | null;
  height: number | null;
  error_code: string | null;
  created_at: TimestampDto;
  retention_expires_at: TimestampDto | null;
};

export type ImageReadGrantDto = {
  url: string;
  expires_at: TimestampDto;
};

/** Ready, sanitized, owned image only. Backend selects approved processor/model/prompt; client cannot override them. */
export type AnalysisStartDto = {
  image_id: UUIDDto;
};

/** Untrusted original suggestion, not an authoritative nutrition value. Unmatched source/portion may be null. Matching to a food is subject to user confirmation. */
export type SuggestedValuesDto = {
  name: string;
  source_record_id: UUIDDto | null;
  portion: PortionInputDto | null;
  estimated_grams: PositiveDecimalDto | null;
  cooking_method: CookingMethodDto;
  original_description: string;
};

export type AnalysisSuggestionDto = {
  id: UUIDDto;
  position: number;
  suggested_values: SuggestedValuesDto;
  confidence: DecimalDto | null;
  quality_flags: (string)[];
};

export type AnalysisErrorDto = {
  code: "timeout" | "provider_unavailable" | "unreadable_image" | "invalid_result" | "policy_blocked";
  message: string;
  retryable: boolean;
};

export type AnalysisResultDto = {
  suggested_name: string | null;
  name_confidence: DecimalDto | null;
  suggestions: (AnalysisSuggestionDto)[];
};

/** result only when succeeded, error only when failed; otherwise null. Confidence is uncalibrated 0..1 or null. Terminal payloads immutable. */
export type AnalysisDto = {
  id: UUIDDto;
  image_id: UUIDDto;
  image_checksum_sha256: ChecksumDto;
  status: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  llm_provider: string;
  requested_model: string;
  resolved_model_version: string | null;
  provider_request_id: string | null;
  prompt_version: string;
  prompt_sha256: Sha256Dto;
  output_schema_version: string;
  result: AnalysisResultDto | null;
  error: AnalysisErrorDto | null;
  attempts: number;
  created_at: TimestampDto;
  started_at: TimestampDto | null;
  completed_at: TimestampDto | null;
};

export type SymptomDto = {
  code: string;
  localized_labels: Record<string, string>;
  vocabulary_version: string;
  retired_at: TimestampDto | null;
};

export type SymptomListDto = {
  items: (SymptomDto)[];
};

export type SymptomWriteDto = { name: string };

/** Ordered visible component codes. Empty array allowed. Does not hide missing-data warnings or change stored calculations. */
export type DisplayPreferencesWriteDto = {
  component_codes: (string)[];
  show_macro_split: boolean;
  show_gi: boolean;
  show_ingredient_breakdown: boolean;
  energy_unit: "kJ" | "kcal";
};

export type DisplayPreferencesDto = {
  component_codes: (string)[];
  show_macro_split: boolean;
  show_gi: boolean;
  show_ingredient_breakdown: boolean;
  energy_unit: "kJ" | "kcal";
  revision: number;
  updated_at: TimestampDto | null;
};

export type ErrorDto = {
  error: {
  code: string;
  message: string;
  details: Record<string, unknown>;
};
};

/** All paths below are relative to /api/v1; auth supplied by API layer. */
export interface MealApiOperations {
  /** GET /food-providers */
  listFoodProviders: { request: Record<string, never>; response: ProviderListDto };
  /** GET /nutrient-components */
  listNutrientComponents: { request: Record<string, never>; response: ComponentListDto };
  /** GET /foods */
  searchFoods: { request: { query: { "q": string; "sources"?: (string)[]; "market"?: string; "locale"?: string; "preparation"?: CookingMethodDto; "limit"?: number; "cursor"?: string; } }; response: FoodPageDto };
  /** GET /foods/{food_id} */
  getFood: { request: { path: { "food_id": UUIDDto; }; query: { "source_record_id"?: UUIDDto; } }; response: FoodDto };
  /** GET /foods/barcode/{gtin} */
  lookupBarcode: { request: { path: { "gtin": GtinDto; }; query: { "sources"?: (string)[]; "market"?: string; "locale"?: string; } }; response: BarcodeResultDto };
  /** GET /custom-foods */
  listCustomFoods: { request: { query: { "limit"?: number; "cursor"?: string; } }; response: CustomFoodPageDto };
  /** POST /custom-foods */
  createCustomFood: { request: { body: CustomFoodWriteDto }; response: CustomFoodDto };
  /** GET /custom-foods/{custom_food_id} */
  getCustomFood: { request: { path: { "custom_food_id": UUIDDto; } }; response: CustomFoodDto };
  /** PATCH /custom-foods/{custom_food_id} */
  updateCustomFood: { request: { path: { "custom_food_id": UUIDDto; }; header: { "If-Match": string; }; body: CustomFoodPatchDto }; response: CustomFoodDto };
  /** DELETE /custom-foods/{custom_food_id} */
  deleteCustomFood: { request: { path: { "custom_food_id": UUIDDto; }; header: { "If-Match": string; } }; response: void };
  /** POST /meal-previews */
  previewMeal: { request: { body: MealCreateDto }; response: MealPreviewDto };
  /** POST /meals */
  createMeal: { request: { header: { "Idempotency-Key": string; }; body: MealCreateDto }; response: MealDto };
  /** GET /meals */
  listMeals: { request: { query: { "from"?: TimestampDto; "to"?: TimestampDto; "limit"?: number; "cursor"?: string; } }; response: MealPageDto };
  /** GET /meals/{meal_id} */
  getMeal: { request: { path: { "meal_id": UUIDDto; } }; response: MealDto };
  /** PATCH /meals/{meal_id} */
  updateMeal: { request: { path: { "meal_id": UUIDDto; }; header: { "If-Match": string; }; body: MealPatchDto }; response: MealDto };
  /** DELETE /meals/{meal_id} */
  deleteMeal: { request: { path: { "meal_id": UUIDDto; }; header: { "If-Match": string; } }; response: void };
  /** GET /meals/{meal_id}/revisions */
  listMealRevisions: { request: { path: { "meal_id": UUIDDto; }; query: { "limit"?: number; "cursor"?: string; } }; response: MealRevisionPageDto };
  /** GET /meals/{meal_id}/revisions/{revision} */
  getMealRevision: { request: { path: { "meal_id": UUIDDto; "revision": number; } }; response: MealRevisionDto };
  /** POST /meal-images/upload-url */
  createMealImageUpload: { request: { body: UploadRequestDto }; response: UploadGrantDto };
  /** POST /meal-images/{image_id}/confirm */
  confirmMealImage: { request: { path: { "image_id": UUIDDto; } }; response: MealImageDto };
  /** GET /meal-images/{image_id} */
  getMealImage: { request: { path: { "image_id": UUIDDto; } }; response: MealImageDto };
  /** POST /meal-images/{image_id}/read-url */
  createMealImageReadUrl: { request: { path: { "image_id": UUIDDto; } }; response: ImageReadGrantDto };
  /** POST /meal-analyses */
  startMealAnalysis: { request: { body: AnalysisStartDto }; response: AnalysisDto };
  /** GET /meal-analyses/{analysis_id} */
  getMealAnalysis: { request: { path: { "analysis_id": UUIDDto; } }; response: AnalysisDto };
  /** POST /meal-analyses/{analysis_id}/cancel */
  cancelMealAnalysis: { request: { path: { "analysis_id": UUIDDto; } }; response: AnalysisDto };
  /** GET /symptoms */
  listSymptoms: { request: { query: { "include_retired"?: boolean; } }; response: SymptomListDto };
  /** POST /symptoms */
  createSymptom: { request: { body: SymptomWriteDto }; response: SymptomDto };
  /** GET /me/nutrition-display-preferences */
  getNutritionDisplayPreferences: { request: Record<string, never>; response: DisplayPreferencesDto };
  /** PUT /me/nutrition-display-preferences */
  updateNutritionDisplayPreferences: { request: { header: { "If-Match": string; }; body: DisplayPreferencesWriteDto }; response: DisplayPreferencesDto };
}
