import type { CookingMethod, Food } from "../types";

const sourceMethods: Record<string, CookingMethod> = {
  RAW: "raw", BOIL: "boiled", BOILDR: "boiled", STEAM: "steamed", FRIE: "fried", BAK: "baked", GRIL: "grilled",
  IND: "other", MASH: "other", MIX: "other", CANN: "other", DRIE: "other", FROZ: "other", ROAS: "other", SALT: "other", SEMI: "other", SMOK: "other", SOUR: "other", X: "unknown"
};

export function foodPreparation(food: Pick<Food, "preparation">): CookingMethod {
  const value = food.preparation ?? "";
  if (["raw", "boiled", "steamed", "fried", "baked", "grilled", "other", "unknown"].includes(value)) return value as CookingMethod;
  return sourceMethods[value] ?? "unknown";
}
