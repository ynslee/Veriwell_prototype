import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = json.loads((ROOT / "server/meals/contract.json").read_text())
defs = spec["components"]["schemas"]


# All schemas come from the same reviewed JSON contract used by Django.
def js(value):
    return json.dumps(value, ensure_ascii=False)


def emit(s):
    if "$ref" in s:
        return s["$ref"].split("/")[-1] + "Schema"
    if "const" in s:
        return "z.literal(" + js(s["const"]) + ")"
    if "enum" in s:
        return "z.enum(" + js(s["enum"]) + ")"
    if "oneOf" in s or "anyOf" in s:
        rows = s.get("oneOf", s.get("anyOf"))
        return "z.union([" + ", ".join(emit(x) for x in rows) + "])"
    if "allOf" in s and "type" not in s:
        out = emit(s["allOf"][0])
        if "not" in s:
            out += ".refine(value => !new RegExp(" + js(s["not"]["pattern"]) + ").test(value))"
        return out
    t = s.get("type")
    if isinstance(t, list):
        return "z.union([" + ", ".join(emit({**s, "type": i}) for i in t) + "])"
    if t == "null":
        return "z.null()"
    if t == "boolean":
        return "z.boolean()"
    if t in ("number", "integer"):
        out = "z.number().finite()" + (".int()" if t == "integer" else "")
        for k, m in [("minimum", "min"), ("maximum", "max")]:
            if k in s:
                out += "." + m + "(" + js(s[k]) + ")"
        return out
    if t == "string":
        out = "z.string()"
        if s.get("format") == "uuid":
            out += ".uuid()"
        if s.get("format") == "date-time":
            out += ".datetime({ offset: true })"
        if s.get("format") == "uri":
            out += ".url()"
        for k, m in [("minLength", "min"), ("maxLength", "max")]:
            if k in s:
                out += "." + m + "(" + str(s[k]) + ")"
        if "pattern" in s:
            out += ".regex(new RegExp(" + js(s["pattern"]) + "))"
        return out
    if t == "array" or "minItems" in s or "maxItems" in s:
        out = "z.array(" + emit(s.get("items", {})) + ")"
        for k, m in [("minItems", "min"), ("maxItems", "max")]:
            if k in s:
                out += "." + m + "(" + str(s[k]) + ")"
        if s.get("uniqueItems"):
            out += (
                ".refine(values => new Set(values.map(value => JSON.stringify(value)))"
                ".size === values.length)"
            )
        return out
    if t == "object":
        if not s.get("properties"):
            return (
                "z.record(z.string(), "
                + emit(
                    s.get("additionalProperties")
                    if isinstance(s.get("additionalProperties"), dict)
                    else {}
                )
                + ")"
            )
        req = s.get("required", [])
        out = (
            "z.object({\n"
            + "".join(
                "  " + k + ": " + emit(v) + ("" if k in req else ".optional()") + ",\n"
                for k, v in s["properties"].items()
            )
            + "})"
        )
        out += ".strict()" if s.get("additionalProperties") is False else ".passthrough()"
        if "minProperties" in s:
            out += ".refine(value => Object.keys(value).length >= " + str(s["minProperties"]) + ")"
        for condition in s.get("allOf", []):
            exprs = []
            for k, v in condition["if"].get("properties", {}).items():
                exprs.append(emit(v) + ".safeParse(record[" + js(k) + "]).success")

            def check(row):
                return (
                    " && ".join(
                        emit(v) + ".safeParse(record[" + js(k) + "]).success"
                        for k, v in row.get("properties", {}).items()
                    )
                    or "true"
                )

            out += (
                ".refine(value => { const record = value as Record<string, unknown>; return ("
                + " && ".join(exprs)
                + ") ? ("
                + check(condition["then"])
                + ") : ("
                + check(condition.get("else", {}))
                + "); })"
            )
        return out
    return "z.unknown()"


lines = [
    "/** Generated from server/meals/contract.json; deterministic phase only. */",
    'import { z } from "zod";',
    "",
]
seen = set()


def deps(v):
    if isinstance(v, dict):
        if "$ref" in v:
            yield v["$ref"].split("/")[-1]
        for x in v.values():
            yield from deps(x)
    elif isinstance(v, list):
        for x in v:
            yield from deps(x)


def output(name):
    if name in seen:
        return
    for d in deps(defs[name]):
        output(d)
    seen.add(name)
    lines.append("export const " + name + "Schema = " + emit(defs[name]) + ";\n")


# Export only deterministic wire resources + writes/error, pulling dependencies.
for name in [
    "ProviderList",
    "ComponentList",
    "Food",
    "FoodPage",
    "BarcodeResult",
    "CustomFoodWrite",
    "CustomFoodPatch",
    "CustomFood",
    "CustomFoodPage",
    "MealCreate",
    "MealPatch",
    "Meal",
    "MealPreview",
    "MealPage",
    "MealRevision",
    "MealRevisionPage",
    "SymptomList",
    "SymptomWrite",
    "DisplayPreferences",
    "DisplayPreferencesWrite",
    "Error",
]:
    output(name)
output = "\n".join(lines).rstrip() + "\n"
target = ROOT / "mobile/features/meals/schemas/mealApi.ts"
parser = argparse.ArgumentParser()
parser.add_argument("--check", action="store_true")
if parser.parse_args().check:
    if target.read_text() != output:
        raise SystemExit("Meal client schemas are stale; regenerate them.")
    print("Meal client schemas match the backend contract.")
else:
    target.write_text(output)
