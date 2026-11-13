export type PortionUnit = "g" | "serving";
export type MealStep = "log" | "editor" | "search" | "portion" | "photo" | "photo-confirm" | "analysis" | "summary" | "history" | "saved";
export type MealId = string;
export type Decimal = string;
export type Instant = string;
export type MealType = "breakfast" | "lunch" | "dinner" | "snack" | "other";
export type CookingMethod = "raw" | "boiled" | "steamed" | "fried" | "baked" | "grilled" | "other" | "unknown";
export type IngredientOrigin = "manual_search" | "barcode" | "llm_suggestion" | "custom";
export type ReviewDecision = "accepted" | "edited" | "rejected";
export type NutrientStatus = "known" | "estimated" | "missing" | "not_applicable" | "below_quantification";
export type Completeness = "complete" | "partial" | "unavailable";

export interface Food {
  id: string;
  name: string;
  servingGrams?: number;
  carbs: number | null;
  protein: number | null;
  fat: number | null;
  method: string;
  custom?: boolean;
}
export interface Ingredient { id: string; food: Food; grams: number; method: string; source: "manual" | "photo-demo" }
export interface MealDraft {
  id: string;
  name: string;
  measuredAt: string;
  mealType?: MealType;
  ingredients: Ingredient[];
  notes: string;
  symptoms: string[];
}
export interface SavedMeal extends MealDraft { savedAt: string; updatedAt?: string }
export interface MealSession { draft: MealDraft; saved: SavedMeal[]; showCalories: boolean; editor?: { mode: "edit" | "reuse"; previousDraft: MealDraft } }
/** Domain types for hooks/services. No transport or calculation implementation. */

export interface SourceTrace {
  providerSlug: string;
  providerFoodId: string;
  datasetKey: string;
  dataType: string;
  datasetVersion: string | null;
  retrievedAt: Instant;
  licenceId: string;
  licenceUrl: string;
  attributionText: string;
  licenceTermsSha256: string;
  mappingVersion: string;
  rawPayloadSha256: string;
  componentCatalogueSha256: string | null;
}

export interface NutrientComponent {
  code: string;
  name: string;
  definition: string;
  tagSystem: string;
  tag: string;
  unit: "g" | "mg" | "ug" | "kJ";
  dictionaryVersion: string;
}

export interface SourceMetadata {
  trace: SourceTrace;
  originalValue: string | null;
  originalUnit: string | null;
  originalPath: string;
  originalBasisQuantity: Decimal | null;
  originalBasisUnit: string | null;
  derivation: Record<string, unknown>;
}

export interface FoodNutrient {
  component: NutrientComponent;
  valuePer100: Decimal | null;
  status: NutrientStatus;
  missingReason: string | null;
  sourceMetadata: SourceMetadata;
}

export interface ConversionEvidence {
  kind: "exact_unit" | "provider" | "app_default" | "user";
  reference: string;
  version: string | null;
  retrievedAt: Instant | null;
  estimated: boolean;
  densityGPerMl: Decimal | null;
  densitySource: string | null;
}

export interface PortionDefinition {
  id: string;
  code: string;
  kind: "household" | "size" | "package" | "serving";
  label: string;
  quantity: Decimal;
  unit: string;
  grams: Decimal | null;
  millilitres: Decimal | null;
  estimated: boolean;
  provenance: ConversionEvidence;
}

export type PortionInput =
  | { kind: "measured"; quantity: Decimal; unit: "g" | "kg" | "ml" | "dl" | "l" }
  | {
      kind: "defined";
      quantity: Decimal;
      definitionId: string;
      /** Final entry amount; preserves the selected provider default separately. */
      measuredOverride?: { kind: "measured"; quantity: Decimal; unit: "g" | "kg" | "ml" | "dl" | "l" };
    };

export interface PortionSnapshot {
  input: PortionInput;
  definitionSnapshot: PortionDefinition | null;
  grams: Decimal | null;
  millilitres: Decimal | null;
  basisUnit: "g" | "ml";
  resolvedBasisQuantity: Decimal;
  estimated: boolean;
  conversion: ConversionEvidence;
}

export interface Food {
  id: string;
  sourceRecordId: string;
  name: string;
  localizedNames: Record<string, string>;
  source: SourceTrace;
  basisQuantity: "100";
  basisUnit: "g" | "ml";
  nutrients: FoodNutrient[];
  portions: PortionDefinition[];
  gtin14s: string[];
  packageSize: { quantity: Decimal; unit: string; source: string } | null;
  densityGPerMl: Decimal | null;
  preparation: string | null;
  qualityFlags: string[];
  completeness: {
    requiredComponentCodes: string[];
    policyVersion: string;
    knownComponentCodes: string[];
    missingComponentCodes: string[];
    estimatedComponentCodes: string[];
  };
  deletedAt: Instant | null;
}

export interface IngredientInput {
  entryId: string;
  sourceRecordId: string;
  portion: PortionInput;
  cookingMethod: CookingMethod;
  cookingNote: string | null;
  origin: IngredientOrigin;
  scannedGtin: string | null;
  suggestionId: string | null;
}

export interface SymptomInput {
  symptomCode: string;
}

export interface AnalysisReview {
  analysisId: string;
  nameDecision: ReviewDecision;
  ingredientDecisions: { suggestionId: string; decision: ReviewDecision; entryId: string | null }[];
}

/** Fully confirmed draft, as opposed to raw text/partially reviewed screen fields. */
export interface MealDraft {
  name: string;
  loggedAt: Instant;
  timezone: string;
  mealType: MealType;
  notes: string | null;
  symptomsAnswer: "unanswered" | "none" | "reported";
  symptoms: SymptomInput[];
  ingredients: IngredientInput[];
  imageIds: string[];
  analysisReviews: AnalysisReview[];
}

export type MealChanges = Partial<Omit<MealDraft, "ingredients">> & {
  ingredients?: (IngredientInput | { entryId: string; reuseSnapshot: true })[];
  changeReason?: string | null;
};

export interface IngredientNutrientSnapshot {
  id: string;
  component: NutrientComponent;
  per100Value: Decimal | null;
  value: Decimal | null;
  status: NutrientStatus;
  missingReason: string | null;
  provenance: SourceMetadata;
  calculationVersion: string;
}

export interface IngredientSnapshot {
  id: string;
  entryId: string;
  foodId: string | null;
  sourceRecordId: string | null;
  name: string;
  cookingMethod: CookingMethod;
  cookingNote: string | null;
  origin: IngredientOrigin;
  scannedGtin: string | null;
  suggestionId: string | null;
  source: SourceTrace;
  portion: PortionSnapshot;
  giInput: {
    status: "available" | "unavailable";
    value: Decimal | null;
    referenceScale: string | null;
    preparation: string | null;
    source: SourceTrace | null;
    reason: string | null;
  };
  nutrients: IngredientNutrientSnapshot[];
}

export interface NutrientTotal {
  component: NutrientComponent;
  value: Decimal | null;
  knownSubtotal: Decimal;
  knownEntries: number;
  totalEntries: number;
  completeness: Completeness;
  estimated: boolean;
  missingEntryIds: string[];
  calculationVersion: string;
}

export type MealGI =
  | {
      status: "unavailable";
      value: null;
      category: null;
      reason: "policy_disabled" | "no_gi_source" | "missing_gi" | "missing_carbohydrate" | "zero_carbohydrate" | "incompatible_preparation";
      algorithmVersion: string;
      missingEntryIds: string[];
    }
  | {
      status: "estimated";
      value: Decimal;
      category: "low" | "moderate" | "high";
      algorithmVersion: string;
      evidenceEntryIds: string[];
      limitations: string[];
    };

export interface NutritionSummary {
  nutrients: NutrientTotal[];
  energyDisplay: {
    value: Decimal | null;
    knownSubtotal: Decimal;
    unit: "kJ" | "kcal";
    completeness: Completeness;
    estimated: boolean;
    derivedFromComponent: "ENERC";
    conversionVersion: string;
  };
  macroSplit: {
    items: { componentCode: "CHOAVL" | "PROT" | "FAT"; grams: Decimal | null; knownSubtotalGrams: Decimal; percent: Decimal | null }[];
    denominatorGrams: Decimal | null;
    percentageBasis: "weight";
    denominatorDefinition: string;
    reason: string | null;
    algorithmVersion: string;
  };
  gi: MealGI;
  derivation: { algorithmVersion: string; algorithmSha256: string; decimalPolicy: string; inputSnapshotIds: string[] };
  warnings: string[];
}

export interface Meal {
  id: MealId;
  revision: number;
  name: string;
  loggedAt: Instant;
  timezone: string;
  mealType: MealType;
  notes: string | null;
  symptomsAnswer: MealDraft["symptomsAnswer"];
  symptoms: (SymptomInput & { labelSnapshot: Record<string, string>; vocabularyVersion: string })[];
  ingredients: IngredientSnapshot[];
  imageIds: string[];
  analysisNameReviews: {
    analysisId: string; decision: ReviewDecision; originalName: string | null;
    confirmedName: string; actorId: string; reviewedAt: Instant;
  }[];
  suggestionReviews: {
    suggestionId: string; analysisId: string; decision: ReviewDecision; entryId: string | null;
    actorId: string; reviewedAt: Instant;
  }[];
  nutrition: NutritionSummary;
  createdAt: Instant;
  updatedAt: Instant;
  deletedAt: Instant | null;
}

export interface MealPreview {
  inputHash: string;
  calculatedAt: Instant;
  ingredients: IngredientSnapshot[];
  nutrition: NutritionSummary;
}

export interface Page<T> { items: T[]; nextCursor: string | null }
export interface MealRevision {
  meal: Meal;
  action: "created" | "edited" | "deleted";
  actorId: string;
  savedAt: Instant;
  changeReason: string | null;
  changedPaths: string[];
}

export interface ProviderFailure {
  providerSlug: string;
  code: "timeout" | "rate_limited" | "unavailable" | "invalid_payload" | "licence_disabled";
  retryable: boolean;
}

export interface FoodPage extends Page<Food> { partial: boolean; providerFailures: ProviderFailure[] }
export interface BarcodeResult { gtin14: string; candidates: Food[]; partial: boolean; providerFailures: ProviderFailure[] }
export interface FoodProvider { slug: string; name: string; capabilities: { search: boolean; detail: boolean; barcode: boolean; bulk: boolean }; enabled: boolean }
export interface CustomFoodInput {
  name: string;
  basisUnit: "g" | "ml";
  nutrients: { componentCode: string; valuePer100: Decimal | null; status: NutrientStatus; originalLabel: string | null; missingReason: string | null }[];
  portions: Omit<PortionDefinition, "id" | "provenance">[];
  densityGPerMl: Decimal | null;
  preparation: string | null;
}
export interface CustomFood { id: string; revision: number; food: Food; createdAt: Instant; updatedAt: Instant; deletedAt: Instant | null }
export interface MealImage {
  id: string;
  status: "pending" | "validating" | "ready" | "rejected" | "expired" | "deleted" | "purged";
  contentType: "image/jpeg" | "image/png";
  readyContentType: "image/jpeg" | null;
  byteLength: number | null;
  uploadedChecksumSha256: string;
  readyChecksumSha256: string | null;
  width: number | null;
  height: number | null;
  errorCode: string | null;
  createdAt: Instant;
  retentionExpiresAt: Instant | null;
}
export interface MealAnalysis {
  id: string;
  imageId: string;
  imageChecksumSha256: string;
  status: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  llmProvider: string;
  requestedModel: string;
  resolvedModelVersion: string | null;
  providerRequestId: string | null;
  promptVersion: string;
  promptSha256: string;
  outputSchemaVersion: string;
  result: {
    suggestedName: string | null;
    nameConfidence: Decimal | null;
    suggestions: {
      id: string; position: number;
      suggestedValues: { name: string; sourceRecordId: string | null; portion: PortionInput | null; estimatedGrams: Decimal | null; cookingMethod: CookingMethod; originalDescription: string };
      confidence: Decimal | null; qualityFlags: string[];
    }[];
  } | null;
  error: { code: "timeout" | "provider_unavailable" | "unreadable_image" | "invalid_result" | "policy_blocked"; message: string; retryable: boolean } | null;
  attempts: number;
  createdAt: Instant;
  startedAt: Instant | null;
  completedAt: Instant | null;
}
export interface Symptom { code: string; localizedLabels: Record<string, string>; vocabularyVersion: string; retiredAt: Instant | null }
export interface NutritionDisplayChoices {
  componentCodes: string[];
  showMacroSplit: boolean;
  showGi: boolean;
  showIngredientBreakdown: boolean;
  energyUnit: "kJ" | "kcal";
}
export interface NutritionDisplayPreferences extends NutritionDisplayChoices { revision: number; updatedAt: Instant | null }
