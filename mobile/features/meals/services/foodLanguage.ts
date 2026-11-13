import type { Food } from "../types";

/** Fineli supplies Finnish, Swedish and English; other app languages use English. */
export function foodLocale(language?: string): "fi" | "sv" | "en" {
  const base = language?.trim().toLowerCase().split(/[-_]/)[0];
  return base === "fi" || base === "sv" ? base : "en";
}

export function foodName(food: Pick<Food, "name" | "localizedNames">, language?: string): string {
  return food.localizedNames[foodLocale(language)]?.trim() || food.localizedNames.en?.trim() || food.name;
}

/** Keep source metadata and nutrient values intact when choosing a display name. */
export function localizeFood(food: Food, language?: string): Food {
  const name = foodName(food, language);
  return name === food.name ? food : { ...food, name };
}
