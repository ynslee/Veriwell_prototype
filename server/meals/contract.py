"""Versioned contract validation shared by API writes and persisted snapshots."""

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator, FormatChecker  # type: ignore[import-untyped]
from referencing import Registry, Resource
from referencing.jsonschema import DRAFT202012

from meals.errors import MealError

SPEC = json.loads(Path(__file__).with_name("contract.json").read_text())
REGISTRY = Registry().with_resource(
    "urn:veriwell:meal:v1", Resource.from_contents(SPEC, default_specification=DRAFT202012)
)


@lru_cache(maxsize=100)
def schema(name: str) -> Draft202012Validator:
    return Draft202012Validator(
        {"$ref": "urn:veriwell:meal:v1#/components/schemas/" + name},
        registry=REGISTRY,
        format_checker=FormatChecker(),
    )


def validate(name: str, value: Any) -> Any:
    error = next(schema(name).iter_errors(value), None)
    if error is not None:
        # jsonschema messages include the rejected value; never expose them.
        raise MealError("VALIDATION_ERROR", "Request does not match " + name + ".")
    return value
