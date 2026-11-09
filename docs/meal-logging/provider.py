"""Backend adapter boundary only; no HTTP, mapping or calculation implementation."""

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Literal, Protocol


@dataclass(frozen=True)
class ProviderVersion:
    provider_slug: str
    dataset_key: str
    data_type: str
    dataset_version: str | None
    retrieved_at: datetime
    licence_id: str
    licence_url: str
    attribution_text: str
    licence_terms_sha256: str
    adapter_version: str
    component_catalogue_sha256: str | None


@dataclass(frozen=True)
class NormalizedNutrient:
    component_code: str
    canonical_unit: str
    value_per_100: Decimal | None
    status: Literal["known", "estimated", "missing", "not_applicable", "below_quantification"]
    missing_reason: str | None
    original_value: str | None
    original_unit: str | None
    original_path: str
    original_basis_quantity: Decimal | None
    original_basis_unit: str | None
    derivation: dict[str, object]  # source derivation IDs, conversions, qualifier/limit


@dataclass(frozen=True)
class NormalizedPortion:
    code: str
    kind: Literal["household", "size", "package", "serving"]
    label: str
    quantity: Decimal
    unit: str
    grams: Decimal | None
    millilitres: Decimal | None
    estimated: bool
    provenance: dict[str, object]


@dataclass(frozen=True)
class NormalizedFood:
    provider_food_id: str  # opaque even if upstream ID is numeric
    name: str
    localized_names: dict[str, str]
    version: ProviderVersion
    basis_unit: Literal["g", "ml"]  # normalized quantity always 100
    nutrients: tuple[NormalizedNutrient, ...]
    portions: tuple[NormalizedPortion, ...]
    gtin14s: tuple[str, ...]
    market: str | None
    package_size: dict[str, object] | None
    density_g_per_ml: Decimal | None
    density_provenance: dict[str, object] | None
    preparation: str | None
    raw_payload: dict[str, object]
    raw_sha256: str
    quality_flags: tuple[str, ...]


@dataclass(frozen=True)
class ProviderPage:
    items: tuple[NormalizedFood, ...]
    next_cursor: str | None  # opaque adapter token, wrapped by API's signed search session


class NutritionProvider(Protocol):
    slug: str
    supports_barcode: bool

    def search(
        self,
        query: str,
        *,
        locale: str,
        market: str | None,
        data_types: tuple[str, ...],
        cursor: str | None,
        limit: int,
    ) -> ProviderPage: ...

    def get_by_id(self, provider_food_id: str, *, locale: str) -> NormalizedFood | None: ...

    def get_by_barcode(
        self, gtin14: str, *, market: str | None, locale: str
    ) -> tuple[NormalizedFood, ...]: ...

    def version_info(self, *, dataset_key: str, data_type: str) -> ProviderVersion: ...
