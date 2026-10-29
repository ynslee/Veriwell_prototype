import i18n from "i18next";

export function formatNumber(value: number, options: Intl.NumberFormatOptions = {}) {
  return new Intl.NumberFormat(i18n.resolvedLanguage ?? i18n.language ?? "en", options).format(value);
}

// The unit/short list style preserves the existing comma-separated English tags.
export function formatList(values: string[]) {
  return new Intl.ListFormat(i18n.resolvedLanguage ?? i18n.language ?? "en", { type: "unit", style: "short" }).format(values);
}
