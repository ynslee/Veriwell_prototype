import { z } from "zod";
import { buildMeasuredAt } from "../../../utils/date";

export const portionSchema = z.number().finite().positive().max(10000);
export const mealNameSchema = z.string().trim().min(1).max(100);
export const photoDescriptionSchema = z.string().trim().min(1).max(1000);
export const customFoodNameSchema = z.string().trim().min(1).max(100);
export function validMealTimestamp(date: string, time: string, now = Date.now()) {
  const value = buildMeasuredAt(date, time);
  return value && new Date(value).getTime() <= now ? value : null;
}
