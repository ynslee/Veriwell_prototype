import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export async function uploadManifest(file: string, baseUrl: string, token: string, fetcher: typeof fetch = fetch) {
  if (!baseUrl || !token) throw new Error("I18N_RELEASES_BASE_URL and I18N_RELEASE_UPLOAD_TOKEN are required in release CI");
  if (!/^https?:\/\//.test(baseUrl)) throw new Error("Invalid release backend URL");
  const response = await fetcher(`${baseUrl.replace(/\/+$/, "")}/v1/i18n/releases`, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: fs.readFileSync(file, "utf8"), signal: AbortSignal.timeout(30_000)
  });
  if (!response.ok) throw new Error(`Release manifest upload failed (${response.status})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  void uploadManifest(process.env.I18N_MANIFEST_PATH ?? "artifacts/i18n-release.json", process.env.I18N_RELEASES_BASE_URL ?? "", process.env.I18N_RELEASE_UPLOAD_TOKEN ?? "")
    .then(() => console.log("Uploaded release key manifest."))
    .catch((error: unknown) => { console.error(error instanceof Error ? error.message : "Release manifest upload failed"); process.exitCode = 1; });
}
