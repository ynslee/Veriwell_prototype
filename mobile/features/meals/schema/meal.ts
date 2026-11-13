import { z } from "zod";
import { buildMeasuredAt } from "../../../utils/date";

export const portionSchema = z.number().finite().positive().max(10000);
export const mealNameSchema = z.string().trim().min(1).max(100);
export const photoDescriptionSchema = z.string().trim().min(1).max(1000);
export const customFoodNameSchema = z.string().trim().min(1).max(100);
const nutrientSchema = z.number().finite().nonnegative().nullable();
export const mealDraftSchema = z.object({
  id: z.string().min(1),
  name: mealNameSchema,
  mealType: z.enum(["breakfast", "lunch", "dinner", "snack"]).optional(),
  measuredAt: z.iso.datetime({ offset: true }).refine(value => Date.parse(value) <= Date.now()),
  ingredients: z.array(z.object({
    id: z.string().min(1), grams: portionSchema, method: z.string().min(1),
    source: z.enum(["manual", "photo-demo"]),
    food: z.object({
      id: z.string().min(1), name: customFoodNameSchema, method: z.string().min(1),
      servingGrams: portionSchema.optional(), custom: z.boolean().optional(),
      carbs: nutrientSchema, protein: nutrientSchema, fat: nutrientSchema
    })
  })).min(1),
  notes: z.string().trim().max(1000),
  symptoms: z.array(z.string().min(1))
});

export function validMealTimestamp(date: string, time: string, now = Date.now()) {
  const value = buildMeasuredAt(date, time);
  return value && new Date(value).getTime() <= now ? value : null;
}
