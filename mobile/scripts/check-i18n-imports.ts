import path from "node:path";
import { fileURLToPath } from "node:url";
import { defaultLanguage } from "../src/i18n/languages.ts";
import { createAppProgram } from "./i18n/extract.ts";

export function checkAppLocaleImports(root: string) {
  const { program } = createAppProgram(root);
  const imported = program.getSourceFiles().map(({ fileName }) => fileName.replaceAll("\\", "/")).filter((file) => /\/src\/i18n\/locales\//.test(file));
  const remote = imported.filter((file) => !file.includes(`/src/i18n/locales/${defaultLanguage}/`));
  if (remote.length) throw new Error(`Non-English locale imported by app code:\n${remote.join("\n")}`);
  if (!imported.length) throw new Error("Import-graph audit found no bundled English resources");
  return imported;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(`App import graph: ${checkAppLocaleImports(process.cwd()).length} English JSON files; no remote locale files.`); }
  catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; }
}
