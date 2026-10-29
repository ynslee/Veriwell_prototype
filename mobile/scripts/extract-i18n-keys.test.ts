import assert from "node:assert/strict";
import { test } from "node:test";
import ts from "typescript";
import { extractSource } from "./i18n/extract.ts";
import { createManifest } from "./extract-i18n-keys.ts";

const extract = (code: string) => extractSource(ts.createSourceFile("fixture.tsx", code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
test("collapses all six plural suffixes and extracts constants and Trans", () => {
  const result = extract('const keys = ["items:count_one", "items:count_few", "items:count_other"]; t("common:actions.save"); <Trans i18nKey="auth:screen.title" />');
  assert.deepEqual(result.keys, ["auth:screen.title", "common:actions.save", "items:count"]);
  assert.deepEqual(result.errors, []);
});
test("unannotated template and concatenated keys fail with file and line", () => {
  for (const code of ['t(`auth:errors.${name}`)', 't("auth:errors." + name)', 't(unknownKey)', '<Trans i18nKey={unknownKey} />']) {
    assert.match(extract(code).errors.join(), /fixture.tsx:1: Unresolved dynamic/);
  }
});
test("explicit annotations admit dynamic keys", () => {
  const result = extract('// i18n-keys: auth:errors.a, auth:errors.b\nt(`auth:errors.${name}`)');
  assert.deepEqual(result.keys, ["auth:errors.a", "auth:errors.b"]);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(extract('// i18n-keys: auth:errors.a\nt("auth:errors." + name)').keys, ["auth:errors.a"]);
});
test("rejects malformed annotations", () => assert.match(extract('// i18n-keys: missingNamespace\nt(key)').errors.join(), /Invalid i18n-keys/));
test("requires release identity and preserves OTA identifiers", () => {
  const metadata = { appVersion: "1", runtimeVersion: "1", buildNumber: "2", updateId: "update-uuid", gitSha: "abc" };
  assert.deepEqual(createManifest(metadata, ["x:b", "x:a", "x:a"], new Date(0)), { ...metadata, generatedAt: new Date(0).toISOString(), keys: ["x:a", "x:b"] });
  assert.throws(() => createManifest({ ...metadata, runtimeVersion: "" }, []), /runtimeVersion/);
  assert.equal(createManifest({ ...metadata, updateId: null }, []).updateId, null);
});
