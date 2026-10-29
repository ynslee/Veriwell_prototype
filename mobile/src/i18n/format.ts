import i18n from "i18next";
import { defaultLanguage } from "./languages";

export const getFormattingLanguage = () => i18n.language || defaultLanguage;

export function formatNumber(value: number, options: Intl.NumberFormatOptions = {}) {
  return new Intl.NumberFormat(getFormattingLanguage(), options).format(value);
}

// The unit/short list style preserves the existing comma-separated English tags.
export function formatList(values: string[]) {
  return new Intl.ListFormat(getFormattingLanguage(), { type: "unit", style: "short" }).format(values);
}
