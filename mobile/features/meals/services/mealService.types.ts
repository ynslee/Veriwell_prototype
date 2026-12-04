import type {
  BarcodeResult, CookingMethod, CustomFood, CustomFoodInput, Food, FoodPage, FoodProvider,
  Meal, MealAnalysis, MealChanges, MealDraft, MealImage, MealPreview, MealRevision,
  NutrientComponent, NutritionDisplayChoices, NutritionDisplayPreferences, Page, Symptom,
} from "../types";

/** Full service design; MealDataService below is the implemented deterministic subset. */
export interface MealService {
  listProviders(options?: RequestOptions): Promise<FoodProvider[]>;
  listNutrientComponents(options?: RequestOptions): Promise<NutrientComponent[]>;
  searchFoods(query: FoodSearch, options?: RequestOptions): Promise<FoodPage>;
  getFood(id: string, sourceRecordId?: string, options?: RequestOptions): Promise<Food>;
  lookupBarcode(gtin: string, filters?: FoodSourceFilters, options?: RequestOptions): Promise<BarcodeResult>;
  listCustomFoods(page?: PageRequest, options?: RequestOptions): Promise<Page<CustomFood>>;
  createCustomFood(input: CustomFoodInput, options?: RequestOptions): Promise<CustomFood>;
  getCustomFood(id: string, options?: RequestOptions): Promise<CustomFood>;
  updateCustomFood(id: string, changes: Partial<CustomFoodInput>, revision: number, options?: RequestOptions): Promise<CustomFood>;
  deleteCustomFood(id: string, revision: number, options?: RequestOptions): Promise<void>;
  preview(input: MealDraft, options?: RequestOptions): Promise<MealPreview>;
  save(input: MealDraft, idempotencyKey: string, options?: RequestOptions): Promise<Meal>;
  copyMeal(id: string, changes: MealChanges, revision: number, idempotencyKey: string, options?: RequestOptions): Promise<Meal>;
  listMeals(range?: MealRange, options?: RequestOptions): Promise<Page<Meal>>;
  getMeal(id: string, options?: RequestOptions): Promise<Meal>;
  updateMeal(id: string, changes: MealChanges, revision: number, options?: RequestOptions): Promise<Meal>;
  deleteMeal(id: string, revision: number, options?: RequestOptions): Promise<void>;
  listRevisions(id: string, page?: PageRequest, options?: RequestOptions): Promise<Page<MealRevision>>;
  getRevision(id: string, revision: number, options?: RequestOptions): Promise<MealRevision>;
  createUpload(input: ImageUploadInput, options?: RequestOptions): Promise<ImageUploadGrant>;
  /** Direct S3 PUT uses the grant's required headers; separate from backend bearer-auth transport. */
  confirmImage(imageId: string, options?: RequestOptions): Promise<MealImage>;
  getImage(imageId: string, options?: RequestOptions): Promise<MealImage>;
  getImageReadUrl(imageId: string, options?: RequestOptions): Promise<{ url: string; expiresAt: string }>;
  startAnalysis(imageId: string, options?: RequestOptions): Promise<MealAnalysis>;
  getAnalysis(id: string, options?: RequestOptions): Promise<MealAnalysis>;
  cancelAnalysis(id: string, options?: RequestOptions): Promise<MealAnalysis>;
  listSymptoms(includeRetired?: boolean, options?: RequestOptions): Promise<Symptom[]>;
  createSymptom(name: string, options?: RequestOptions): Promise<Symptom>;
  getDisplayPreferences(options?: RequestOptions): Promise<NutritionDisplayPreferences>;
  updateDisplayPreferences(input: NutritionDisplayChoices, revision: number, options?: RequestOptions): Promise<NutritionDisplayPreferences>;
}

export interface RequestOptions { signal?: AbortSignal }
export interface PageRequest { cursor?: string; limit?: number }
export interface FoodSourceFilters { sources?: string[]; market?: string; locale?: string }
export interface FoodSearch extends FoodSourceFilters, PageRequest { q: string; preparation?: CookingMethod }
export interface MealRange extends PageRequest { from?: string; to?: string }
export interface ImageUploadInput { contentType: "image/jpeg" | "image/png"; byteLength: number; checksumSha256: string }
export interface ImageUploadGrant { imageId: string; uploadUrl: string; method: "PUT"; requiredHeaders: Record<string, string>; expiresAt: string; maxBytes: number }
export type MealServiceErrorKind = "authentication" | "network" | "timeout" | "http" | "invalid_response";
export interface MealServiceError { kind: MealServiceErrorKind; status?: number; code?: string; details?: unknown }

/** Implemented deterministic service surface. Image/recognition methods are excluded. */
export type MealDataService = Omit<MealService,
  "createUpload" | "confirmImage" | "getImage" | "getImageReadUrl" |
  "startAnalysis" | "getAnalysis" | "cancelAnalysis">;
