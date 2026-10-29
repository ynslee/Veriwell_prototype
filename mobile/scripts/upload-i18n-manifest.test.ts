import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { uploadManifest } from "./upload-i18n-manifest.ts";

test("uploads the artifact with a CI credential and rejects HTTP failures", async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "i18n-upload-")), "manifest.json");
  fs.writeFileSync(file, '{"keys":[]}');
  const fetcher = async (url: string | URL | Request, init?: RequestInit) => {
    assert.equal(String(url), "https://example.test/v1/i18n/releases");
    assert.equal((init?.headers as Record<string, string>).Authorization, "Bearer test-ci-token");
    assert.equal(init?.body, '{"keys":[]}');
    return { ok: false, status: 403 } as Response;
  };
  await assert.rejects(uploadManifest(file, "https://example.test/", "test-ci-token", fetcher), /403/);
  await assert.rejects(uploadManifest(file, "", ""), /required/);
});
