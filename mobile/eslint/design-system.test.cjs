/* global __dirname */
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { ESLint, Linter, RuleTester } = require("eslint");
const fs = require("node:fs");
const parser = require("@typescript-eslint/parser");
const plugin = require("./design-system.cjs");

RuleTester.describe = describe;
RuleTester.it = it;
const tester = new RuleTester({
  languageOptions: { parser, parserOptions: { ecmaFeatures: { jsx: true } } },
  plugins: { "design-system": plugin }
});
const violation = { messageId: "violation" };
const legacy = (rule, allowances) => ({ "design-system": {
  root: path.resolve("."), legacy: { "screen.tsx": { [rule]: allowances } }
} });

tester.run("design-system/no-arbitrary-values", plugin.rules["no-arbitrary-values"], {
  valid: [
    'const node = <View className="w-full max-w-form p-lg text-body" />;',
    'const classes = `flex-1 ${active ? "text-body" : "text-small"}`;',
    { code: 'const x = "w-[48px]";', filename: path.resolve("screen.tsx"), settings: legacy("no-arbitrary-values", { "w-[48px]": 1 }) }
  ],
  invalid: [
    { code: 'const node = <View className="md:w-[48px] p-[14px]" />;', errors: [violation, violation] },
    { code: 'const node = <ScrollView contentContainerClassName="pb-[118px]" />;', errors: [violation] },
    { code: 'const classes = active ? "text-[13px]" : "text-[14px]";', errors: [violation, violation] },
    { code: 'const classes = `w-[${width}px]`;', errors: [violation] },
    { code: 'const classes = `flex-1 ${active ? "w-[48px]" : "w-full"}`;', errors: [violation] },
    { code: 'const classes = "[width:48px]";', errors: [violation] },
    { code: 'const x = "w-[48px] w-[48px]";', filename: path.resolve("screen.tsx"), settings: legacy("no-arbitrary-values", { "w-[48px]": 1 }), errors: [violation] },
    { code: 'const x = "w-full";', filename: path.resolve("screen.tsx"), settings: legacy("no-arbitrary-values", { "w-[48px]": 1 }), errors: [{ messageId: "stale" }] },
    { code: 'const x = "w-[48px]";', filename: path.resolve("new-screen.tsx"), settings: legacy("no-arbitrary-values", { "w-[48px]": 1 }), errors: [violation] }
  ]
});

tester.run("design-system/no-numeric-sizes", plugin.rules["no-numeric-sizes"], {
  valid: [
    'const node = <View style={{ width: "50%", padding: spacing.lg, margin: 0, flex: 1, opacity: 0.72 }} />;',
    'const styles = StyleSheet.create({ line: { borderWidth: StyleSheet.hairlineWidth } });',
    'const node = <View style={[{ width: measuredWidth, height: width / ratio }, style]} />;',
    { code: 'const node = <View style={{ width: 48 }} />;', filename: path.resolve("screen.tsx"), settings: legacy("no-numeric-sizes", { "width:48": 1 }) }
  ],
  invalid: [
    { code: 'const node = <View style={{ width: 48, height: 52, fontSize: 13 }} />;', errors: [violation, violation, violation] },
    { code: 'const node = <View style={[{ paddingHorizontal: 14 }, styles.card]} />;', errors: [violation] },
    { code: 'const node = <Pressable style={({ pressed }) => ({ marginTop: pressed ? 4 : 8 })} />;', errors: [violation, violation] },
    { code: 'const styles = StyleSheet.create({ card: { minHeight: 44, gap: 12, borderRadius: 6 } });', errors: [violation, violation, violation] },
    { code: 'const options = { tabBarStyle: { height: 82 }, tabBarLabelStyle: { fontSize: 12 } };', errors: [violation, violation] },
    { code: 'const style = { "width": 44, ["height"]: 48, marginTop: -4 };', errors: [violation, violation, violation] },
    { code: 'const style = { width: 48 as const };', errors: [violation] },
    { code: 'const style = { width: 48, height: 48 };', filename: path.resolve("screen.tsx"), settings: legacy("no-numeric-sizes", { "width:48": 1 }), errors: [violation] },
    { code: 'const style = { width: 0 };', filename: path.resolve("screen.tsx"), settings: legacy("no-numeric-sizes", { "width:48": 1 }), errors: [{ messageId: "stale" }] }
  ]
});

tester.run("design-system/explain-exceptions", plugin.rules["explain-exceptions"], {
  valid: [
    '// eslint-disable-next-line design-system/no-arbitrary-values -- Calendar seventh.\nconst cell = "w-full";',
    '/* eslint-disable design-system/no-numeric-sizes -- Intrinsic artwork coordinates. */\nconst shape = {};',
    '// A normal geometry comment.\nconst value = 1;'
  ],
  invalid: [
    { code: '// eslint-disable-next-line design-system/no-numeric-sizes\nconst value = 1;', errors: [{ messageId: "reason" }] },
    { code: '/* eslint-disable design-system/no-arbitrary-values */\nconst value = 1;', errors: [{ messageId: "reason" }] },
    { code: '// eslint-disable-next-line design-system/no-numeric-sizes --\nconst value = 1;', errors: [{ message: /Definition for rule/ }, { messageId: "reason" }] }
  ]
});

it("honors explained exceptions, rejects missing reasons, and detects obsolete disables", () => {
  const linter = new Linter();
  const config = [{
    languageOptions: { parser }, plugins: { "design-system": plugin },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      "design-system/no-arbitrary-values": "error",
      "design-system/no-numeric-sizes": "error",
      "design-system/explain-exceptions": "error"
    }
  }];
  const check = (code) => linter.verify(code, config);
  assert.deepEqual(check('// eslint-disable-next-line design-system/no-arbitrary-values -- Calendar seventh.\nconst cell = "w-[14.2857%]";'), []);
  assert.deepEqual(check('// eslint-disable-next-line design-system/no-numeric-sizes -- Intrinsic artwork size.\nconst style = { width: 48 };'), []);
  assert.equal(check('// eslint-disable-next-line design-system/no-arbitrary-values\nconst cell = "w-[14.2857%]";')[0].ruleId, "design-system/explain-exceptions");
  assert.match(check('// eslint-disable-next-line design-system/no-arbitrary-values -- Calendar seventh.\nconst cell = "w-full";')[0].message, /Unused eslint-disable/);
});

it("enforces the real project configuration on new files and extra legacy occurrences", async () => {
  const root = path.resolve(__dirname, "..");
  const eslint = new ESLint({ cwd: root });
  const errors = async (code, file) => (await eslint.lintText(code, { filePath: path.join(root, file) }))[0]
    .messages.filter((message) => message.ruleId?.startsWith("design-system/"));
  const probe = 'import { View } from "react-native"; export const Probe = () => <View className="w-[48px]" style={{ padding: 14 }} />;';
  const newErrors = await errors(probe, "features/demo/components/GuardrailProbe.tsx");
  assert.deepEqual(newErrors.map((message) => message.ruleId).sort(), ["design-system/no-arbitrary-values", "design-system/no-numeric-sizes"]);
  assert.deepEqual(await errors(probe.replace("w-[48px]", "w-full").replace("padding: 14", "padding: 0"), "features/demo/components/GuardrailProbe.tsx"), []);
  const file = "components/ScreenContainer.tsx";
  const source = fs.readFileSync(path.join(root, file), "utf8");
  assert.deepEqual(await errors(source, file), []);
  assert.equal((await errors(source + '\nexport const extraClasses = "pb-[118px]";', file)).length, 1);
});
