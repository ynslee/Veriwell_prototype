import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { checkAppLocaleImports } from "./check-i18n-imports.ts";

test("accepts English imports and rejects an accidental remote locale import", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-imports-"));
  fs.mkdirSync(path.join(root, "app"));
  fs.writeFileSync(path.join(root, "tsconfig.json"), JSON.stringify({ compilerOptions: { resolveJsonModule: true, esModuleInterop: true, module: "commonjs" } }));
  for (const code of ["en", "fi"]) {
    const directory = path.join(root, "src/i18n/locales", code); fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, "common.json"), '{"title":"Example"}');
  }
  const source = path.join(root, "app/index.ts");
  fs.writeFileSync(source, 'import en from "../src/i18n/locales/en/common.json"; export { en };');
  assert.equal(checkAppLocaleImports(root).length, 1);
  fs.appendFileSync(source, 'import fi from "../src/i18n/locales/fi/common.json"; export { fi };');
  assert.throws(() => checkAppLocaleImports(root), /Non-English locale imported/);
});
