"""Provider boundary. All adapters yield explicit keyed values, never positional guesses."""

import hashlib
import json
from datetime import datetime
from decimal import Decimal
from typing import Any, Protocol
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from meals.errors import MealError


class NutritionProvider(Protocol):
    slug: str
    supports_barcode: bool

    def search(self, query: str, *, locale: str, limit: int) -> list[dict[str, Any]]: ...
    def get_by_id(self, food_id: str, *, locale: str) -> dict[str, Any]: ...
    def get_by_barcode(self, gtin14: str, *, locale: str) -> list[dict[str, Any]]: ...
    def version_info(self) -> dict[str, Any]: ...

    def normalize(self, raw: dict[str, Any], *, locale: str = "fi") -> dict[str, Any]: ...


def fingerprint(value: Any) -> str:
    raw = json.dumps(value, sort_keys=True, separators=(",", ":"), default=str).encode()
    return hashlib.sha256(raw).hexdigest()


def fetch_json(url: str) -> Any:
    try:
        request = Request(url, headers={"User-Agent": "VeriWell/0.1 (nutrition integration)"})
        with urlopen(request, timeout=8) as response:  # noqa: S310 -- adapter-owned fixed hosts
            body = response.read(5_000_001)
        if len(body) > 5_000_000:
            raise ValueError("Provider payload too large")
        return json.loads(body, parse_float=Decimal)
    except (HTTPError, URLError, TimeoutError, OSError, ValueError):
        # URL may contain the FDC key. Never propagate raw exceptions to logs/API errors.
        raise MealError(
            "PROVIDER_UNAVAILABLE", "Nutrition source unavailable.", status=503
        ) from None


def iso(value: datetime) -> str:
    return value.isoformat().replace("+00:00", "Z")
