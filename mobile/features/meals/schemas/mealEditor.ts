import { z } from "zod";
import { getMeasurementDateTimeInputs, validateLogDateTime } from "../../../utils/date";

export const portionSchema = z.number().finite().positive().max(10000);
export const mealNameSchema = z.string().trim().min(1).max(100);
export const photoDescriptionSchema = z.string().trim().min(1).max(1000);
export const customFoodNameSchema = z.string().trim().min(1).max(100);
export function validateMealTimestamp(date: string, time: string, now = new Date(), original?: string) {
  const previous = original ? getMeasurementDateTimeInputs(original) : undefined;
  const result = validateLogDateTime(date, time, now, previous);
  return result.timestamp && original && previous?.date === date.trim() && previous.time === time.trim()
    ? { ...result, timestamp: original }
    : result;
}
