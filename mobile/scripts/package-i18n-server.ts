import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { languages } from "../src/i18n/languages.ts";

export function packageServerTranslations(destination: string, source = path.resolve("src/i18n/locales")) {
  fs.mkdirSync(destination, { recursive: true });
  fs.writeFileSync(path.join(destination, "languages.json"), JSON.stringify(languages, null, 2) + "\n");
  for (const { code } of languages) {
    const directory = path.join(source, code);
    if (!fs.existsSync(directory)) continue;
    fs.mkdirSync(path.join(destination, "locales", code), { recursive: true });
    for (const file of fs.readdirSync(directory).filter((file) => file.endsWith(".json"))) {
      fs.copyFileSync(path.join(directory, file), path.join(destination, "locales", code, file));
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  packageServerTranslations(path.resolve(process.argv[2] ?? "../server/translation-assets"));
  console.log("Packaged server-only translation resources and registry.");
}
