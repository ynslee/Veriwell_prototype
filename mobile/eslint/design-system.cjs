const path = require("node:path");

// Counted allowances preserve existing screens until their reviewed migration.
// Counts are consumed once per file/rule, so extra copies cannot use the allowance.
function reporter(context, rule) {
  const settings = context.settings["design-system"] ?? {};
  const filename = path.relative(settings.root ?? context.cwd, context.filename).split(path.sep).join("/");
  const remaining = { ...(settings.legacy?.[filename]?.[rule] ?? {}) };
  return {
    report(node, value) {
      if (remaining[value] > 0) {
        remaining[value]--;
      } else {
        context.report({ node, messageId: "violation", data: { value } });
      }
    },
    finish(node) {
      for (const [value, count] of Object.entries(remaining)) {
        if (count > 0) context.report({ node, messageId: "stale", data: { value, count } });
      }
    }
  };
}
const stale = "Remove {{count}} unused allowance(s) for '{{value}}' from eslint/design-system-baseline.json.";
const exception = "For necessary geometry, use an eslint-disable-next-line comment with -- and a reason.";

const noArbitraryValues = {
  meta: {
    type: "suggestion", schema: [],
    docs: { description: "Use named tokens instead of arbitrary Tailwind values." },
    messages: {
      violation: `Arbitrary utility '{{value}}' needs a token or responsive layout. ${exception}`,
      stale
    }
  },
  create(context) {
    const reports = reporter(context, "no-arbitrary-values");
    function check(node, text) {
      // Includes arbitrary properties, negatives, variants and returned class strings.
      // Scan all strings so assigning a class to a variable does not bypass the rule.
      const pattern = /[a-z][a-z0-9-]*-\[[^\]]+\]|\[[a-z-]+:[^\]]+\]/gi;
      for (const match of text.matchAll(pattern)) reports.report(node, match[0]);
    }
    return {
      Literal(node) { if (typeof node.value === "string") check(node, node.value); },
      TemplateLiteral(node) {
        // Expressions are visited independently; join only this template's static parts.
        check(node, node.quasis.map((part) => part.value.cooked ?? part.value.raw).join("${expression}"));
      },
      "Program:exit": reports.finish
    };
  }
};

const sizeProperties = new Set([
  "width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight", "flexBasis",
  "fontSize", "lineHeight", "letterSpacing", "gap", "rowGap", "columnGap",
  "padding", "paddingHorizontal", "paddingVertical", "paddingTop", "paddingRight",
  "paddingBottom", "paddingLeft", "paddingStart", "paddingEnd",
  "margin", "marginHorizontal", "marginVertical", "marginTop", "marginRight",
  "marginBottom", "marginLeft", "marginStart", "marginEnd",
  "borderRadius", "borderTopLeftRadius", "borderTopRightRadius",
  "borderBottomLeftRadius", "borderBottomRightRadius", "borderTopStartRadius",
  "borderTopEndRadius", "borderBottomStartRadius", "borderBottomEndRadius",
  "borderWidth", "borderTopWidth", "borderRightWidth", "borderBottomWidth",
  "borderLeftWidth", "borderStartWidth", "borderEndWidth"
]);
function numericValues(node) {
  if (node.type === "Literal" && typeof node.value === "number") return [{ node, value: node.value }];
  if (node.type === "UnaryExpression" && ["-", "+"].includes(node.operator) &&
      node.argument.type === "Literal" && typeof node.argument.value === "number") {
    return [{ node, value: node.operator === "-" ? -node.argument.value : node.argument.value }];
  }
  if (node.type === "ConditionalExpression") return [...numericValues(node.consequent), ...numericValues(node.alternate)];
  if (node.type === "LogicalExpression") return [...numericValues(node.left), ...numericValues(node.right)];
  if (["TSAsExpression", "TSSatisfiesExpression", "TSNonNullExpression"].includes(node.type)) return numericValues(node.expression);
  return [];
}
const noNumericSizes = {
  meta: {
    type: "suggestion", schema: [],
    docs: { description: "Use tokens for numeric size properties in UI source, including StyleSheet and navigation options." },
    messages: { violation: `Numeric size '{{value}}' needs a token. ${exception}`, stale }
  },
  create(context) {
    const reports = reporter(context, "no-numeric-sizes");
    return {
      Property(node) {
        const key = !node.computed && node.key.type === "Identifier" ? node.key.name :
          node.key.type === "Literal" ? node.key.value : undefined;
        if (!sizeProperties.has(key)) return;
        for (const item of numericValues(node.value)) {
          // Zero resets/intrinsic layout are structural, not design sizes.
          if (item.value !== 0) reports.report(item.node, `${key}:${item.value}`);
        }
      },
      "Program:exit": reports.finish
    };
  }
};
const explainExceptions = {
  meta: {
    type: "suggestion", schema: [],
    docs: { description: "Explain inline design-system exceptions." },
    messages: { reason: "Name the design-system rule and explain the exception after --." }
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const match = comment.value.trim().match(/^eslint-disable(?:-next-line|-line)?\b([^]*?)(?:\s--\s+([^]+))?$/);
          if (!match) continue;
          const rules = match[1].trim();
          if ((rules === "" || rules.includes("design-system/")) &&
              (rules === "" || !match[2]?.trim())) {
            context.report({ loc: comment.loc, messageId: "reason" });
          }
        }
      }
    };
  }
};
module.exports = {
  rules: {
    "no-arbitrary-values": noArbitraryValues,
    "no-numeric-sizes": noNumericSizes,
    "explain-exceptions": explainExceptions
  }
};
