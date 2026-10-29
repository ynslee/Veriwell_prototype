import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { languages, defaultLanguage } from "../src/i18n/languages.ts";
import { compareCatalogs, readCatalog } from "./i18n/catalog.ts";

export function checkLocales(directory: string) {
  const english = readCatalog(path.join(directory, defaultLanguage));
  const reports: { language: string; errors: string[]; warnings: string[] }[] = [];
  const folders = fs.readdirSync(directory, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name);
  for (const code of new Set([...folders, ...languages.filter(({ enabled }) => enabled).map(({ code }) => code)])) {
    const language = languages.find((entry) => entry.code === code);
    try {
      if (!language) throw new Error(`Unknown language folder: ${code}`);
      reports.push({ language: code, ...compareCatalogs(english, readCatalog(path.join(directory, code)), code, language.enabled) });
    } catch (error) {
      reports.push({ language: code, errors: [error instanceof Error ? error.message : String(error)], warnings: [] });
    }
  }
  return reports;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const reports = checkLocales(path.resolve("src/i18n/locales"));
  for (const report of reports) {
    console.log(`${report.language}: ${report.errors.length} errors, ${report.warnings.length} warnings`);
    report.errors.forEach((error) => console.error(`  ERROR ${error}`));
    report.warnings.forEach((warning) => console.warn(`  WARN ${warning}`));
  }
  if (reports.some(({ errors }) => errors.length)) process.exitCode = 1;
}
