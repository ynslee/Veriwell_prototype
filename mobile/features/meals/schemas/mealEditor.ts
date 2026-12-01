import { z } from "zod";
import { buildMeasuredAt, earliestLogDate, getMeasurementDateTimeInputs } from "../../../utils/date";

export const portionSchema = z.number().finite().positive().max(10000);
export const mealNameSchema = z.string().trim().min(1).max(100);
export const photoDescriptionSchema = z.string().trim().min(1).max(1000);
export const customFoodNameSchema = z.string().trim().min(1).max(100);
export function validateMealTimestamp(date: string, time: string, now = new Date(), original?: string) {
  const value = buildMeasuredAt(date, time);
  if (!value || new Date(value) > now) return { timestamp: null, error: "invalid" } as const;
  if (original) {
    const previous = getMeasurementDateTimeInputs(original);
    if (date.trim() === previous.date && time.trim() === previous.time) {
      return { timestamp: original, error: null } as const;
    }
  }
  if (new Date(value) < earliestLogDate(now)) return { timestamp: null, error: "tooOld" } as const;
  return { timestamp: value, error: null } as const;
}
