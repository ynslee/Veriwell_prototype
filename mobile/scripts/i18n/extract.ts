import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { baseKey, readCatalog } from "./catalog.ts";

export function sourceFiles(directory: string): string[] {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(file) : /\.[jt]sx?$/.test(file) && !/\.(test|spec)\.|\.d\.ts$/.test(file) ? [file] : [];
  });
}

// Extended from Phase 1's AST scanner. Both the usage check and release
// manifest consume this extractor, including keys stored in constants.
export function extractSource(source: ts.SourceFile, checker?: ts.TypeChecker) {
  const keys = new Set<string>(), errors: string[] = [];
  const qualify = (key: string) => baseKey(key.includes(":") ? key : `common:${key}`);
  const record = (key: string) => keys.add(qualify(key));
  function callKey(node: ts.Node, expression: ts.Expression) {
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line;
    const nearby = source.text.slice(source.getPositionOfLineAndCharacter(Math.max(0, line - 2), 0), node.end);
    const annotation = [...nearby.matchAll(/i18n-keys:\s*([^\r\n*]+)/g)].at(-1)?.[1];
    if (annotation) {
      for (const key of annotation.split(",").map((value) => value.trim())) {
        if (!/^[a-z][\w-]*:[\w.]+$/.test(key)) errors.push(`${source.fileName}:${line + 1}: Invalid i18n-keys annotation ${key}`);
        else record(key);
      }
      return;
    }
    if (ts.isStringLiteralLike(expression) && !ts.isTemplateExpression(expression)) { record(expression.text); return; }
    const constructed = ts.isTemplateExpression(expression) || ts.isBinaryExpression(expression);
    const type = !constructed && checker?.getTypeAtLocation(expression);
    const variants = type ? (type.isUnion() ? type.types : [type]) : [];
    if (variants.length && variants.every((variant) => variant.isStringLiteral())) {
      variants.forEach((variant) => record((variant as ts.StringLiteralType).value));
      return;
    }
    // Literal conditional Trans keys are statically resolvable without a program.
    if (ts.isConditionalExpression(expression)) {
      callKey(node, expression.whenTrue); callKey(node, expression.whenFalse); return;
    }
    errors.push(`${source.fileName}:${line + 1}: Unresolved dynamic i18n key; add // i18n-keys: namespace:key, namespace:other`);
  }
  function visit(node: ts.Node) {
    if (ts.isStringLiteralLike(node) && /^[a-z][\w-]*:[a-zA-Z]\w*(?:\.[a-zA-Z]\w*)*$/.test(node.text)
      && !ts.isBinaryExpression(node.parent) && !ts.isTemplateSpan(node.parent)) record(node.text);
    if (ts.isCallExpression(node) && (node.expression.getText(source) === "t" || node.expression.getText(source).endsWith(".t"))) {
      if (node.arguments[0]) callKey(node, node.arguments[0]);
    }
    if (ts.isJsxAttribute(node) && node.name.getText(source) === "i18nKey" && node.initializer) {
      if (ts.isStringLiteral(node.initializer)) record(node.initializer.text);
      else if (ts.isJsxExpression(node.initializer) && node.initializer.expression) callKey(node, node.initializer.expression);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return { keys: [...keys].sort(), errors };
}

export function createAppProgram(root: string) {
  const files = ["app", "components", "features", "hooks", "utils", "providers", "constants", "src"].flatMap((directory) => sourceFiles(path.join(root, directory)));
  const config = ts.readConfigFile(path.join(root, "tsconfig.json"), ts.sys.readFile);
  const options = ts.parseJsonConfigFileContent(config.config, ts.sys, root).options;
  return { files, program: ts.createProgram(files, options) };
}

export function extractProject(root: string) {
  const { files, program } = createAppProgram(root), checker = program.getTypeChecker();
  const keys = new Set<string>(), errors: string[] = [];
  for (const file of files) {
    const source = program.getSourceFile(file);
    if (!source) continue;
    const result = extractSource(source, checker);
    result.keys.forEach((key) => keys.add(key));
    errors.push(...result.errors);
  }
  const defined = new Set([...readCatalog(path.join(root, "src/i18n/locales/en")).keys()].map(baseKey));
  for (const key of keys) if (!defined.has(key)) errors.push(`Missing English key: ${key}`);
  return { keys: [...keys].sort(), errors, unused: [...defined].filter((key) => !keys.has(key)).sort() };
}
