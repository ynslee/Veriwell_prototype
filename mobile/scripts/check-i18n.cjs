/* global __dirname */
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const localeDir = path.join(root, "src/i18n/locales/en");
const defined = new Set();
const used = new Set();
const errors = [];

for (const file of fs.readdirSync(localeDir).filter((name) => name.endsWith(".json"))) {
  const ns = file.slice(0, -5);
  const walk = (object, parts = []) => {
    for (const [key, value] of Object.entries(object)) {
      const next = [...parts, key];
      if (!/^[a-z][a-zA-Z0-9]*(?:_(?:one|other|zero))?$/.test(key)) errors.push(`Invalid key: ${ns}:${next.join(".")}`);
      if (typeof value === "string") {
        if (next.length > 2) errors.push(`Key exceeds two levels: ${ns}:${next.join(".")}`);
        defined.add(`${ns}:${next.join(".")}`);
      } else walk(value, next);
    }
  };
  walk(JSON.parse(fs.readFileSync(path.join(localeDir, file), "utf8")));
}

function files(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? files(file) : /\.[jt]sx?$/.test(file) && !/\.(?:test|spec)\./.test(file) ? [file] : [];
  });
}

function record(key, location) {
  key = key.includes(":") ? key : `common:${key}`;
  const forms = [key, `${key}_one`, `${key}_other`, `${key}_zero`].filter((candidate) => defined.has(candidate));
  if (!forms.length) errors.push(`${location}: Missing English key ${key}`);
  for (const form of forms) used.add(form);
  if (defined.has(`${key}_one`) !== defined.has(`${key}_other`)) errors.push(`${location}: Incomplete plural forms for ${key}`);
}

for (const file of ["app", "components", "features", "hooks", "utils", "providers", "constants", "src"].flatMap((dir) => files(path.join(root, dir)))) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const location = (node) => `${path.relative(root, file)}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}`;
  const visit = (node) => {
    // Key maps are deliberately stored as fully qualified string literals. This
    // also checks keys used indirectly by t(map[id]) without executing app code.
    if (ts.isStringLiteralLike(node) && /^[a-z]+:[a-zA-Z][\w.]*$/.test(node.text)) record(node.text, location(node));
    if (ts.isCallExpression(node) && (node.expression.getText(source) === "t" || node.expression.getText(source).endsWith(".t"))) {
      const key = node.arguments[0];
      if (key && ts.isStringLiteralLike(key) && !key.text.includes(":")) record(key.text, location(key));
      if (key && ts.isTemplateExpression(key)) errors.push(`${location(key)}: Store explicit keys in a key map instead of constructing keys`);
    }
    if (ts.isJsxAttribute(node) && node.name.getText(source) === "i18nKey" && node.initializer && ts.isStringLiteral(node.initializer) && !node.initializer.text.includes(":")) record(node.initializer.text, location(node));
    ts.forEachChild(node, visit);
  };
  visit(source);
}

const unused = [...defined].filter((key) => !used.has(key)).sort();
for (const key of unused) errors.push(`Unused English key: ${key}`);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else console.log(`Checked ${defined.size} English keys: no missing or unused keys.`);
