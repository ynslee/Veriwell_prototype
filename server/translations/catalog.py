import json
import re
from pathlib import Path
from typing import Any

from django.conf import settings

PLURAL_SUFFIX = re.compile(r"_(zero|one|two|few|many|other)$")


def base_key(key: str) -> str:
    return PLURAL_SUFFIX.sub("", key)


def registry() -> list[dict[str, Any]]:
    root = Path(settings.I18N_TRANSLATIONS_ROOT)
    values = json.loads((root / "languages.json").read_text(encoding="utf-8"))
    if not isinstance(values, list) or not all(
        isinstance(value, dict)
        and isinstance(value.get("code"), str)
        and re.fullmatch(r"[a-z]{2,8}", value["code"])
        and isinstance(value.get("enabled"), bool)
        for value in values
    ):
        raise ValueError("Invalid language registry")
    return values


def read_language(code: str) -> dict[str, Any]:
    root = Path(settings.I18N_TRANSLATIONS_ROOT) / "locales" / code
    resources: dict[str, Any] = {}
    files = sorted(root.glob("*.json"))
    if not files:
        raise ValueError("Missing language resources")

    def validate(value: object, depth: int = 0) -> None:
        if not isinstance(value, dict) or depth > 30:
            raise ValueError("Invalid translation object")
        for key, child in value.items():
            if not isinstance(key, str) or key in {"__proto__", "constructor", "prototype"}:
                raise ValueError("Invalid translation key")
            if not isinstance(child, str):
                validate(child, depth + 1)

    for file in files:
        if not re.fullmatch(r"[a-z][\w-]*", file.stem):
            raise ValueError("Invalid namespace")
        data = json.loads(file.read_text(encoding="utf-8"))
        validate(data)
        resources[file.stem] = data
    return resources


def keys_in(resources: dict[str, Any]) -> set[str]:
    output: set[str] = set()

    def walk(value: dict[str, Any], prefix: str) -> None:
        for key, child in value.items():
            qualified = f"{prefix}.{key}" if prefix else key
            if isinstance(child, str):
                output.add(base_key(qualified))
            else:
                walk(child, qualified)

    for namespace, values in resources.items():
        walk(values, f"{namespace}:")
    # The namespace separator is not a nesting level.
    return {key.replace(":.", ":", 1) for key in output}


def filter_resources(resources: dict[str, Any], retained: set[str]) -> dict[str, Any]:
    def walk(values: dict[str, Any], prefix: str) -> dict[str, Any]:
        result: dict[str, Any] = {}
        for key, value in values.items():
            qualified = f"{prefix}{key}" if prefix.endswith(":") else f"{prefix}.{key}"
            if isinstance(value, str):
                if base_key(qualified) in retained:
                    result[key] = value
            else:
                child = walk(value, qualified)
                if child:
                    result[key] = child
        return result

    return {
        namespace: filtered
        for namespace, values in resources.items()
        if (filtered := walk(values, f"{namespace}:"))
    }
