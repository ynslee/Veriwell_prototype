import { z } from "zod";
import { accountProfileSchema, tokenPairSchema } from "../../features/auth/schemas/authApi";
import { glucoseApiErrorEnvelopeSchema, glucoseEntryPageSchema, glucoseEntryResponseSchema, glucoseTagPageSchema, glucoseTagResponseSchema } from "../../features/glucose/schemas/glucoseApi";
import { DisplayPreferencesSchema, ErrorSchema, FoodPageSchema, MealPageSchema, MealPreviewSchema, MealSchema, ProviderListSchema, SymptomListSchema } from "../../features/meals/schemas/mealApi";
import { todayPreferencesSchema, todaySummarySchema } from "../../features/today/schemas/todayApi";

// The same validators guard real Django responses and all default MSW responses.
export const responseSchemas = {
  registration: accountProfileSchema, profile: accountProfileSchema, tokens: tokenPairSchema,
  glucoseEntry: glucoseEntryResponseSchema, glucosePage: glucoseEntryPageSchema,
  tag: glucoseTagResponseSchema, tagPage: glucoseTagPageSchema, glucoseError: glucoseApiErrorEnvelopeSchema,
  foodPage: FoodPageSchema, mealPreview: MealPreviewSchema, meal: MealSchema,
  mealPage: MealPageSchema, displayPreferences: DisplayPreferencesSchema,
  providers: ProviderListSchema, symptoms: SymptomListSchema, mealError: ErrorSchema,
  today: todaySummarySchema, todayPreferences: todayPreferencesSchema,
  authError: z.object({ non_field_errors: z.array(z.string()).min(1) })
} satisfies Record<string, z.ZodType>;

export type ResponseKind = keyof typeof responseSchemas;
export function validateResponse(kind: ResponseKind, body: unknown) {
  responseSchemas[kind].parse(body);
  return body;
}
