import re
from collections.abc import Sequence
from typing import Any

from django.db import models


class PostgreSQLEnumField(models.CharField):
    """A CharField stored as a named PostgreSQL enum type."""

    def __init__(self, *args: Any, enum_type: str, **kwargs: Any) -> None:
        if re.fullmatch(r"[a-z][a-z0-9_]*", enum_type) is None:
            raise ValueError("PostgreSQL enum type names must be simple lowercase identifiers.")
        self.enum_type = enum_type
        super().__init__(*args, **kwargs)

    def db_type(self, connection: Any) -> str | None:
        if connection.vendor == "postgresql":
            return self.enum_type
        return super().db_type(connection)

    def get_placeholder(self, value: Any, compiler: Any, connection: Any) -> str:
        if connection.vendor == "postgresql":
            return f"%s::{self.enum_type}"
        return super().get_placeholder(value, compiler, connection)  # type: ignore[misc]

    def deconstruct(self) -> tuple[str, str, Sequence[Any], dict[str, Any]]:
        name, path, args, kwargs = super().deconstruct()
        kwargs["enum_type"] = self.enum_type
        return name, path, args, kwargs
