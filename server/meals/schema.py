"""Publish the same 3.1 contract used for runtime validation and client generation."""

import re
from copy import deepcopy
from typing import Any

from drf_spectacular.openapi import AutoSchema
from drf_spectacular.plumbing import ComponentRegistry, ResolvedComponent

from meals.contract import SPEC

PREFIX = "MealContract"


def rewrite(value: Any) -> Any:
    if isinstance(value, list):
        return [rewrite(child) for child in value]
    if not isinstance(value, dict):
        return value
    if "$ref" in value and value["$ref"].startswith("#/components/"):
        _, _, kind, name = value["$ref"].split("/")
        if kind == "schemas":
            return {"$ref": "#/components/schemas/" + PREFIX + name}
        return rewrite(deepcopy(SPEC["components"][kind][name]))
    return {key: rewrite(child) for key, child in value.items()}


class MealAutoSchema(AutoSchema):
    def get_operation(
        self, path: str, path_regex: str, path_prefix: str, method: str, registry: ComponentRegistry
    ) -> dict[str, Any] | None:
        self.registry = registry
        self.path = path
        self.path_regex = path_regex
        self.path_prefix = path_prefix
        self.method = method.upper()
        if self.is_excluded():
            return None
        base = {"security": self.get_auth()}
        actual = path.removeprefix("/api/v1")
        shape = re.sub(r"\{[^}]+\}", "{}", actual)
        match = next(
            (
                item
                for template, item in SPEC["paths"].items()
                if re.sub(r"\{[^}]+\}", "{}", template) == shape
            ),
            None,
        )
        if match is None or method.lower() not in match:
            return base
        for name, definition in SPEC["components"]["schemas"].items():
            registry.register_on_missing(
                ResolvedComponent(
                    name=PREFIX + name,
                    type=ResolvedComponent.SCHEMA,
                    schema=rewrite(definition),
                    object=definition,
                )
            )
        operation = rewrite(deepcopy(match[method.lower()]))
        parameters = rewrite(deepcopy(match.get("parameters", [])))
        actual_names = re.findall(r"\{([^}]+)\}", actual)
        for parameter, name in zip(parameters, actual_names, strict=True):
            parameter["name"] = name
        operation["parameters"] = parameters + operation.get("parameters", [])
        return {**base, **operation}
