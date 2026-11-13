import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { foodName } from "../services/foodLanguage";
import type { Food } from "../types";

export function useFoodName() {
  const { i18n } = useTranslation();
  return useCallback((food: Pick<Food, "name" | "localizedNames">) => foodName(food, i18n.language), [i18n.language]);
}
