# Food providers and provenance

Provider metadata selects an adapter through a dotted `adapter_key` under `meals.providers`. Capabilities describe search/detail/barcode/bulk support; `enabled` controls availability. Each provider food has one stable local Food identity and append-only source revisions. Meals pin those revisions instead of looking up current provider values during calculation.

## Fineli local catalogue

The proof of concept imports the official Fineli CSV ZIP into the existing PostgreSQL database. A successful import sets `cache_policy.lookup_mode=local`; searches, including unmatched queries, use only the stored catalogue. The import requires no API credentials. The retained API adapter is a separate ingestion path; direct requests from this environment received Cloudflare browser challenges. Supported THL API access is not a runtime dependency of the local catalogue.

The supplied release 20.0 archive contains 4,232 nutrient-bearing foods, 74 component definitions and 20,043 portion rows. Six additional food metadata rows have no nutrient rows and are skipped with an explicit count. Names and portion labels cover Finnish, Swedish and English. The ZIP is approximately 1.95 MB and its files total 11.06 MB unpacked; a local PostgreSQL import occupies about 88 MB including indexes and retained provenance. Database storage depends on revisions and PostgreSQL layout.

[Fineli's open-data page](https://fineli.fi/fineli/en/avoin-data) publishes the downloads and CC BY 4.0 attribution terms. The importer reads the release from `descript.txt`, validates semicolon CSV/Windows-1252 text, explicit component units, foreign references, duplicate identities and decimal-comma values. It reads bounded ZIP members in memory without extracting paths.

| Core component | Fineli CSV code | Source unit |
| --- | --- | --- |
| Energy `ENERC` | ENERC | KJ |
| Protein `PROT` | PROT | G |
| Fat `FAT` | FAT | G |
| Available carbohydrate `CHOAVL` | CHOAVL | G |
| By-difference carbohydrate `CHOCDF` | CHOCDF | G |
| Dietary fibre `FIBTG` | FIBT | G |
| Total sugars `SUGAR` | SUGAR | G |
| Sodium `NA` | NA | MG |

All original component rows remain in raw provenance; the API exposes the eight core definitions. FIBC/FIBINS are not substituted for FIBT, CHOCDF is not substituted for CHOAVL and salt is not relabelled as sodium. Empty/absent values stay missing; explicit zero stays zero with a legacy-zero quality flag. Original numeric tokens and acquisition/method codes are retained. EDPORT remains source metadata; no extra edible-weight multiplier is applied to the nutrient basis. Cooking preparation retains the source PROCESS code.

Food-specific PORTS/PORTM/PORTL and household measures become immutable portion definitions. The user can override a selected amount per meal; imports and meal edits never rewrite the shared provider default. No density or missing serving weight is invented.

## Source revisions

The importer commits atomically and can validate without writes. Each source revision records the archive SHA-256, component catalogue hash, release, mapping version, retrieval timestamp, source rows and attribution. The import date is not a dataset release date. Identical archive/locale/mapping imports create no additional revisions; a changed archive checksum creates revisions even for unchanged food values. Foods absent from a later archive are not automatically removed.

The HTTP adapter accepts only reviewed 100 g keyed fields and serving weights. It does not infer the order of Fineli's positional nutrient array. Unmapped/ambiguous fields remain missing. Imported/API data share the same local identities and meal snapshot mechanism.

## Optional FoodData Central

The FDC adapter is installed but disabled in provider metadata. Enabling it requires a server-only FDC_API_KEY and an explicit provider configuration change. It maps reviewed full-detail responses, preserves source units/method metadata and supports explicitly mass-based branded servings. By-difference carbohydrate remains distinct from available carbohydrate. Uncertain liquid bases and unmapped energy variants are not inferred.

GTINs are validated strings with leading zeros preserved and normalized to GTIN-14. Barcode responses can contain several source candidates. Fineli has no verified barcode capability, and no barcode-capable provider is enabled by default. No Open Food Facts, GS1 or commercial provider is configured.

## Custom foods

The seeded user-entered provider stores private account-owned foods. Edits append source revisions; deleting a custom food hides it from new selection. Previously saved ingredients retain their old values and can reuse their snapshots without reading the deleted source. Private foods never become public search results or fill missing nutrients in a different provider's food.
