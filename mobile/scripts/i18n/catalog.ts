import fs from "node:fs";
import path from "node:path";

export const pluralSuffix = /_(zero|one|two|few|many|other)$/;
export const baseKey = (key: string) => key.replace(pluralSuffix, "");
export type Catalog = Map<string, string>;

export function flattenResources(value: unknown, prefix = "", output: Catalog = new Map()): Catalog {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`Expected object at ${prefix || "resources"}`);
  for (const [key, child] of Object.entries(value)) {
    if (!key || ["__proto__", "prototype", "constructor"].includes(key)) throw new Error(`Invalid key at ${prefix}.${key}`);
    const qualified = prefix ? `${prefix}.${key}` : key;
    if (typeof child === "string") output.set(qualified, child);
    else flattenResources(child, qualified, output);
  }
  return output;
}

export function readCatalog(directory: string): Catalog {
  const output: Catalog = new Map();
  for (const file of fs.readdirSync(directory).filter((name) => name.endsWith(".json")).sort()) {
    const namespace = file.slice(0, -5);
    for (const [key, value] of flattenResources(JSON.parse(fs.readFileSync(path.join(directory, file), "utf8")))) output.set(`${namespace}:${key}`, value);
  }
  return output;
}

function tokens(value: string, regex: RegExp) {
  return [...new Set([...value.matchAll(regex)].map((match) => match[1].trim()))].sort().join("|");
}

export function compareCatalogs(english: Catalog, translated: Catalog, code: string, enabled: boolean) {
  const errors: string[] = [], warnings: string[] = [];
  const groups = (catalog: Catalog) => {
    const result = new Map<string, Map<string, string>>();
    for (const [key, value] of catalog) {
      const base = baseKey(key), suffix = key.match(pluralSuffix)?.[1] ?? "";
      const forms = result.get(base) ?? new Map<string, string>();
      forms.set(suffix, value);
      result.set(base, forms);
    }
    return result;
  };
  const source = groups(english), target = groups(translated);
  for (const base of source.keys()) {
    if (!target.has(base)) (enabled ? errors : warnings).push(`Missing key: ${base}`);
  }
  for (const [base, forms] of target) {
    const original = source.get(base);
    if (!original) { errors.push(`Extra key: ${base}`); continue; }
    if ([...original.keys(), ...forms.keys()].some(Boolean)) {
      for (const category of new Intl.PluralRules(code).resolvedOptions().pluralCategories) {
        if (!forms.has(category)) errors.push(`Missing plural ${category}: ${base}`);
      }
    }
    for (const [form, value] of forms) {
      const key = form ? `${base}_${form}` : base;
      if (code !== "en" && !value.trim()) errors.push(`Empty string: ${key}`);
      const reference = original.get(form) ?? original.get("other") ?? original.get("") ?? original.values().next().value!;
      const placeholders = /{{-?\s*([^},]+?)(?:\s*,[^}]*)?\s*}}/g;
      if (tokens(value, placeholders) !== tokens(reference, placeholders)) errors.push(`Placeholder mismatch: ${key}`);
      const tags = /<\/?(\d+)(?:\s[^>]*)?\s*\/?>/g;
      if (tokens(value, tags) !== tokens(reference, tags)) errors.push(`Trans tag mismatch: ${key}`);
    }
  }
  return { errors, warnings };
}
