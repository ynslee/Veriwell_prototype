import assert from "node:assert/strict";
import { test } from "node:test";
import { compareCatalogs, flattenResources } from "./i18n/catalog.ts";

const english = new Map([["common:title", "Hello {{name}} <0>link</0>"], ["common:count_one", "{{count}} item"], ["common:count_other", "{{count}} items"]]);
const check = (changes: Record<string, string | null>, enabled = true) => {
  const target = new Map(english);
  for (const [key, value] of Object.entries(changes)) { if (value === null) target.delete(key); else target.set(key, value); }
  return compareCatalogs(english, target, "fi", enabled);
};
test("accepts a matching catalog", () => assert.deepEqual(check({}), { errors: [], warnings: [] }));
test("missing enabled keys fail, disabled keys warn", () => {
  assert.match(check({ "common:title": null }).errors.join(), /Missing key/);
  assert.equal(check({ "common:title": null }, false).errors.length, 0);
  assert.match(check({ "common:title": null }, false).warnings.join(), /Missing key/);
});
test("extra keys fail", () => assert.match(check({ "common:old": "old" }).errors.join(), /Extra key/));
test("missing plural categories fail", () => assert.match(check({ "common:count_one": null }).errors.join(), /Missing plural one/));
test("placeholder mismatch fails", () => assert.match(check({ "common:title": "Hello <0>link</0>" }).errors.join(), /Placeholder mismatch/));
test("indexed Trans tags must match", () => assert.match(check({ "common:title": "Hello {{name}} <1>link</1>" }).errors.join(), /Trans tag mismatch/));
test("empty non-English strings fail", () => assert.match(check({ "common:title": " " }).errors.join(), /Empty string/));
test("supports six-category languages without requiring English's exact forms", () => {
  const source = new Map([["x:count_one", "{{count}} item"], ["x:count_other", "{{count}} items"]]);
  const arabic = new Map(new Intl.PluralRules("ar").resolvedOptions().pluralCategories.map((form) => [`x:count_${form}`, "{{count}}"]));
  assert.equal(compareCatalogs(source, arabic, "ar", true).errors.length, 0);
  const korean = new Map([["x:count_other", "{{count}}"]]);
  assert.equal(compareCatalogs(source, korean, "ko", true).errors.length, 0);
});
test("rejects non-string leaves and arrays", () => {
  assert.throws(() => flattenResources({ nested: { key: 42 } }), /Expected object/);
  assert.throws(() => flattenResources({ nested: [] }), /Expected object/);
});
