# Provider research and normalization

Verified against official pages on 2026-11-06. Links identify the actual checked resources; opaque/missing fields are not inferred from memory.

## Current deterministic adapter scope (2026-11-09)

The runtime adapters and explicit import paths are documented in [implementation.md](implementation.md). The proof of concept uses the official Fineli CSV ZIP with local-only searches after import. Component codes/units, multilingual names and food-specific serving weights are validated; source release, archive/catalogue hashes, raw values and method metadata are preserved. The eight core components are exposed; other source rows remain in raw provenance. The retained API adapter uses reviewed keyed fields rather than positional nutrient arrays. Direct HTTP requests here returned Cloudflare challenges (403), so live availability is not claimed. FDC is opt-in and conservatively limits supported units/data shapes. The mappings below also describe broader planned coverage; unsupported current values remain missing.

## Fineli

THL publishes search (`GET /fineli/api/v1/foods?q=...`), detail (`/foods/{id}`), components (`/components`), bulk CSV/household measures and Swagger links. Fineli attribution must identify THL/Fineli without implying endorsement. Open data is CC BY 4.0; API terms link THL's licence/disclaimer. Persist attribution, licence URL, terms hash and transformations in dataset and snapshots. [Official open-data/API entrypoint](https://fineli.fi/fineli/fi/avoin-data), [THL licence](https://yhteistyotilat.fi/wiki08/spaces/THLKA/pages/27557991/THL+n+avoimen+datan+lisenssi+ja+vastuuvapauslauseke).

The linked [Swagger UI](https://fineli.fi/fineli/swagger-ui/index.html) has no readable schema in this research environment; guessed `/v3/api-docs` could not be retrieved. Therefore route/payload checks below are verified live examples, not a claim of a fully validated generated API spec. **OPEN QUESTION:** obtain and pin Fineli's machine-readable Swagger schema and documented array-order guarantee before production adapter completion. Fail closed on unrecognized structure/order.

| Checked detail field | Canonical mapping |
|---|---|
| `id`, `name.fi/sv/en` | opaque provider ID and localized names |
| `unit`, `amount` | basis; normalize only verified mass/volume units |
| `data[]` | nutrient array paired with pinned component catalogue; preserve index in provenance |
| `units[].code`, `.mass` | per-food serving key and gram equivalence; PORTS/M/L -> S/M/L |
| `preparationMethod[].code` | source preparation; no automatic cooking transform |
| named `energy`, `energyKcal`, `carbohydrate`, `protein`, `fat`, `fiber` | cross-check only; conflicts with array block affected components |

The current [food example 11060](https://fineli.fi/fineli/api/v1/foods/11060) includes these fields. Never hardcode its component indices or serving weights globally.

[Component catalogue](https://fineli.fi/fineli/api/v1/components) supplies `id`, `code`, `unitOfMeasurement.code`, `eufdName.code` and `eurofirName.code`. Adapter map: ENERC→ENERC/kJ; FAT→FAT/g; PROT→PROT/g; CHO with eufdName CHOAVL→CHOAVL/g; fibre→FIBTG only after semantic/unit verification. Catalogue order/content hash and mapping version accompany each import. No positional matching by nutrient name or assumptions that named aliases have identical precision. App dictionary tags are normalized identifiers, not invented claims that every upstream code is INFOODS.

Fineli's inspected endpoints provide no verified GTIN/package lookup or explicit dataset release version. Adapter capability barcode=false; retrieval time + payload/catalogue hash records freshness without fabricating a dataset version. Fineli is a composition source, not assumed to be a Nordic branded-product catalogue.

## USDA FoodData Central

The [official API guide](https://fdc.nal.usda.gov/api-guide/) documents server-side API keys, search/detail, public-domain CC0 data and requested USDA attribution. Default quota is 1,000 requests/hour/IP; observe runtime quota headers. Do not send the key from mobile or include it in stored request URLs/logs. Caching/transforming is allowed under CC0; retain requested attribution in our provenance.

The user's [HTML API spec](https://fdc.nal.usda.gov/api-spec/fdc_api.html) is a renderer; the guide links this [machine-readable official JSON specification](https://api.nal.usda.gov/fdc/v1/json-spec?api_key=DEMO_KEY), which was inspected directly. Its examples/required lists contain inconsistencies (including Survey `datatype` vs `dataType`); real fixture validation remains necessary.

| FDC detail/search field | Canonical mapping |
|---|---|
| `fdcId`, `description`, `dataType` | source ID, name, dataset type |
| `publicationDate`, `modifiedDate` | metadata, not a global dataset version |
| `foodNutrients[].nutrient.id/number/unitName`, `.amount` | full-response nutrient lookup, unit/value/path |
| search's `nutrientId`, `unitName`, `value` | abridged search only; fetch full detail before logging |
| `foodNutrientDerivation` | retained source derivation metadata |
| `gtinUpc` | checksum-validated GTIN mapping; Branded only |
| `servingSize`, `servingSizeUnit`, `householdServingFullText` | labelled serving, not package mass |
| `foodPortions[].amount/gramWeight/measureUnit/portionDescription` | serving equivalence; grams for the stated amount |
| `labelNutrients` | per-serving label values; never treat as per-100g |

Full details are mapped before persistence; do not deserialize all data types as Branded. Foundation, SR Legacy, Branded and Survey (FNDDS) remain distinct dataset/type strings. Foundation includes analytical context; SR is legacy; Survey is prepared/consumed foods; Branded is label/manufacturer data. [Official data-type documentation](https://fdc.nal.usda.gov/data-documentation/).

Proposed initial adapter map includes nutrient 1003→PROT, 1004→FAT, 1005→CHOCDF (not CHOAVL), 1008 kcal→ENERC kJ using 4.184, and direct kJ energy only when its definition matches. The [USDA FNDDS nutrient-ID table](https://www.ars.usda.gov/ARSUserFiles/80400530/pdf/fndds/2021_2023_FNDDS_Doc.pdf) documents these IDs; fixtures must still verify each API response shape. Match ID plus expected unit/definition, not a text label. Do not add multiple energy variants together or silently switch between Atwater-specific/general definitions. Retain method/factor and reject conflicts. Foundation energy variants 2047/2048 use general/specific Atwater factors; preserve the distinction, select one by reviewed policy and never sum them. [Foundation energy documentation](https://fdc.nal.usda.gov/Foundation_Foods_Documentation/). Unknown nutrient IDs are retained raw but excluded from canonical totals until mapped.

Use `/foods/search` with query + `dataType` + pageNumber/pageSize, then `/food/{fdcId}?format=full`. Barcode support is an adapter search followed by **exact normalized** `gtinUpc` equality (or local imported GTIN index), not an invented dedicated FDC barcode route. Never select a fuzzy text hit. Some FDC schemas don't expose package size: return it unavailable, not servingSize repurposed as package size. Branded values may be per 100 g **or 100 ml**; identify the basis from source derivation metadata and independently identify label serving basis; liquid/label ambiguities must fail normalization rather than assume density. [Official branded-data documentation](https://fdc.nal.usda.gov/GBFPD_Documentation/) explains label data and derivations.

## Nordic packaged-product candidates (not selected)

Budget decision, 2026-11-09: evaluate free/freemium options for the initial release; defer paid-only integrations. The existing Open Food Facts candidate remains on the barcode evaluation track, subject to the licence and coverage gates below. GS1 remains a documented future alternative, not an initial paid dependency. This budget decision does not select a barcode provider or change the adapter boundary. Prefer Fineli's food-specific serving data for editable frontend defaults; preserve original provider definitions and user overrides separately rather than overwriting the cache. Missing Fineli defaults do not justify inventing portion weights.

| Candidate | Trade-offs / enablement gate |
|---|---|
| Open Food Facts | Open, barcode-first, community coverage can be benchmarked for Finland/Sweden/Norway/Denmark. Accuracy/completeness varies. ODbL database, DbCL contents and CC BY-SA images have different obligations; assess combined/derived database and redistribution obligations before enabling, including exports and snapshots. Keep attribution/licence per record; do not upload meal photos or private custom foods. |
| GS1 Finland Synkka / GS1 Data | Supplier/GDSN product data; paid/contractual access and market/private-label subscriptions may be needed. GS1 documentation announces transition to GS1 Data in autumn 2026: verify current integration and commercial terms, Nordic cross-pool coverage, caching, historical snapshots, user exports, post-termination rights and product-image rights. No assumption of a public unrestricted GTIN REST endpoint. |

[OFF official developer documentation](https://openfoodfacts.github.io/openfoodfacts-server/api/) identifies licence categories, User-Agent and rate limits, and now recommends v3 for product reads while search support differs by version. A local product cache/bulk import can reduce dependence on rate-limited search; pin the chosen version in that adapter. [GS1 official current integration documentation](https://gs1.fi/en/customersupport/synkka/documentation) distinguishes My Products, Public Products and Media APIs. Obtain a representative barcode test set and written snapshot rights before selecting either candidate. No coverage percentage or SLA is assumed here.

## Extension, persistence and cache policy

The [Python protocol](provider.py) defines search, detail, barcode and version_info; all return canonical Decimal values and provenance. Decode numeric source tokens directly to Decimal, preserve their original lexical value, and quantize canonical storage under the mapping/calculation version; do not round-trip through binary floats. Capability false yields no unsupported network call; provider failures are typed (unsupported, not_found, rate_limited, timeout, unavailable, invalid_payload, licence_disabled) at the orchestrator boundary. Not found is distinct from provider unavailable. Provider cursor is opaque. **ASSUMPTION:** the adapter resolver discovers entrypoints keyed by `adapter_key`; adding an adapter package plus a FoodProvider seed row is sufficient. Dataset rows and mapped nutrient/serving data are created through normal import, with no core-table migration, provider-specific columns or provider enum. Adapter-owned mapping constants/reviewed fixtures handle new components against dictionary seeds.

Search persistence: normalize public search candidates into the shared catalog only after complete details, using one Food per provider/ID; unnormalized search hits are not loggable. Store each retrieved payload as a new immutable FoodSourceRecord and advance Food.current_source_record_id atomically. Never overwrite old values. Dedupe identical payload/catalogue/mapping hashes when safe, retaining the actual retrieval metadata for the selected revision. API selection pins a specific revision, so a cache refresh cannot change a draft silently. Custom records are private and never in public caches. Do not merge FDC branded and Fineli generic nutrients to “complete” a food.

**ASSUMPTION:** search cache TTL 5 minutes, detail freshness 7 days, barcode negative cache 15 minutes, configurable per provider and subordinate to licence. Saved meal snapshots have the approved health-record retention, independent of freshness TTL. Cache expiry is not deletion of retained source evidence. If a provider's terms disallow immutable snapshots/export, disable that provider for logging; do not pretend a link alone satisfies traceability. Save can use a pinned stale revision with an explicit source-age warning; deleted/invalid/unlicensed new selections return 422. Historical snapshot reads remain local during outages.

Multi-provider search materializes a bounded result session (10 minutes, max 500 fully resolved foods), ranks deterministically by reviewed locale/market relevance, then pages with a signed owner/query/filter/session cursor. Do not blindly mix upstream page numbers into a cross-provider cursor. Partial success returns per-provider failures and partial=true; all selected providers unavailable returns 503. Search session IDs/cache values reveal user queries and are user-scoped, short-lived, absent from analytics. Stateless list cursors for saved meals use logged_at DESC,id DESC; concurrent edits can move records across pages (documented eventual list consistency).

Raw payload retention is governed by provider terms; it must be enough to reproduce normalization, with body hash and mapping version. A hash without retained evidence is insufficient. Private custom/LLM payloads follow erasure rules, not a public food cache policy. Freeze licence/version/attribution into snapshots even if provider rows or source payloads later disappear.
