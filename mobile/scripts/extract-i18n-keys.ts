import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { extractProject } from "./i18n/extract.ts";
import { baseKey } from "./i18n/catalog.ts";

export type ReleaseMetadata = { appVersion: string; runtimeVersion: string; buildNumber: string; updateId: string | null; gitSha: string };
export function createManifest(metadata: ReleaseMetadata, keys: string[], now = new Date()) {
  for (const [key, value] of Object.entries(metadata)) {
    if (key === "updateId" && value === null) continue;
    if (typeof value !== "string" || !value.trim()) throw new Error(`Missing release metadata: ${key}`);
  }
  return { ...metadata, generatedAt: now.toISOString(), keys: [...new Set(keys.map(baseKey))].sort() };
}

export function generateManifest(root: string, metadata: ReleaseMetadata, output: string) {
  const result = extractProject(root);
  if (result.errors.length) throw new Error(result.errors.join("\n"));
  const manifest = createManifest(metadata, result.keys);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(manifest, null, 2) + "\n");
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const root = process.cwd();
    if (process.env.I18N_RELEASE_KIND === "update" && !process.env.I18N_UPDATE_ID) throw new Error("OTA releases require I18N_UPDATE_ID");
    const manifest = generateManifest(root, {
      appVersion: process.env.I18N_APP_VERSION ?? JSON.parse(fs.readFileSync("app.json", "utf8")).expo.version,
      runtimeVersion: process.env.I18N_RUNTIME_VERSION ?? "",
      buildNumber: process.env.I18N_BUILD_NUMBER ?? "",
      updateId: process.env.I18N_UPDATE_ID || null,
      gitSha: process.env.I18N_GIT_SHA ?? execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim()
    }, path.resolve(process.env.I18N_MANIFEST_PATH ?? "artifacts/i18n-release.json"));
    console.log(`Wrote manifest with ${manifest.keys.length} base keys.`);
  } catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; }
}
