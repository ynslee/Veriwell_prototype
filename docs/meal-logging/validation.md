# Design validation record

## 2026-11-09 Fineli bulk catalogue

- Full backend regression suite: **71 passed** on isolated PostgreSQL 17, using a non-superuser/non-BYPASSRLS role. Eleven new cases cover the ZIP import, explicit nutrient semantics/units, missing versus zero values, source methods, localized names/encoding/quoted CSV, invalid inputs, atomic rollback, dry runs, local-only unmatched searches, repeat-import deduplication, portion overrides and historical meal stability.
- The supplied release 20.0 ZIP validates and imports in full: **4,232 foods, 33,856 core nutrient rows, 20,043 portion definitions**. Six food metadata rows without nutrient rows are reported and skipped. All 74 original source components remain in per-food raw provenance; eight core definitions are exposed through the existing API.
- The real archive's second import creates **zero** new revisions and reports **4,232 unchanged** records. Archive size is 1,954,388 bytes compressed and 11,057,549 bytes unpacked. Catalogue tables, indexes and TOAST storage total about **88 MB** in the isolated PostgreSQL database after the first import; this is a measured local footprint, not a deployment capacity guarantee.
- API requests using the real imported catalogue found Finnish (`omena`), Swedish (`äpple`) and English (`apple`) matches. Preview and saved nutrient totals match, a 150 g portion override retains the original provider default, and unmatched queries return a complete empty result without an upstream request.
- Scoped mypy, Ruff and formatting pass. Generated client schemas still match the unchanged backend contract. No frontend code or contract changes were needed for bulk ingestion.
- The two additive meal migrations and runtime grants were applied to the local development backend, and the full archive was imported there. Search/detail/preview/save also pass through the actual `veriwell_app` role (`NOSUPERUSER NOBYPASSRLS`) on Python 3.13; synthetic validation writes were rolled back. Backend readiness returns 200, and the migration-role schema check reports no changes. The downloaded archive stays in ignored `tempdocs`; no archive is added to source control. Earlier records below describe their original validation dates and database state.

## 2026-11-09 deterministic implementation

- PostgreSQL 17 in an isolated container, including a non-superuser/non-BYPASSRLS test role: **60 backend tests passed** across accounts, glucose, translations, health and meals. The new meal cases cover snapshots, editable default/override, density, partial totals, simple symptoms, source deletion, idempotency, cursor/owner isolation, GTIN, offline-import provenance and schema publication.
- **17 client tests passed** for meal transport/services/hooks plus the existing authenticated glucose integration tests, with `EXPO_PUBLIC_USE_MOCKS=false` so those tests use their supplied transports.
- Full mobile TypeScript check and targeted ESLint passed. Runtime client schemas match the versioned backend contract.
- Real TypeScript auth/API/service calls to a localhost-only Django instance using the production-style restricted DB role passed: create/search custom food, preview/save/replay, edit/delete source, preserve meal history, conflict detection, preferences and second-account denial.
- Meal migrations rolled back to zero and reapplied on the disposable PostgreSQL 17 database. `makemigrations --check --dry-run` reports no changes. This exercised actual forward/reverse SQL and seed operations, not just ORM parsing.
- Generated OpenAPI **3.1** validates with the OpenAPI specification validator and contains the canonical deterministic contract; deferred image/analysis endpoints are absent. drf-spectacular reports zero new warnings. Its existing serializer-inference diagnostics for translations.ReleaseManifestView/KeyUsageView remain outside this change.
- Scoped Ruff/format and mypy checks pass for the new backend and modified runtime modules. Whole-server mypy retains the existing `server/tests/test_glucose.py:165` object-vs-UUID lookup error. Running Ruff from server/ as documented retains the existing accounts/serializers.py:46 line-length error; that unrelated file was not changed for this feature.

The execution host used Python 3.14 and Node 20.18; the repository targets Python 3.13 and newer Node versions. PostgreSQL validation now uses the exact target major version (17). Repeat normal CI on the supported language runtimes before merging.

At this initial implementation checkpoint no migration had been applied to the existing application database; the subsequent Fineli bulk setup above applies them locally. Temporary HTTP/database processes were isolated from the user's running services. Direct live Fineli requests returned HTTP 403 here; recorded/synthetic mappings and explicit offline imports were tested. Nordic barcode coverage and provider enablement still require the documented integration work. See implementation.md for the implemented scope and setup.

## 2026-11-09 decision update

Updated the unreleased OpenAPI design, DTO/domain types, ORM symptom selection and documentation to reflect the user's answers. All 82 JSON schemas passed Draft 2020-12 meta-validation, and every internal OpenAPI reference resolved. Contract examples accepted the original provider serving and an explicit positive user override, rejected zero/unsupported override units, accepted simple symptom codes and rejected severity/time request fields, and accepted macro weight-basis output while rejecting an energy basis or missing gram denominator. The revised Django declaration parses and contains the unique revision/symptom constraint without severity/time columns. Full mobile typecheck and ESLint on the three meal type/interface files passed with zero warnings.

The earlier database exercises below describe the 2026-11-06 baseline. They were not repeated for this design-only amendment; generate and validate the revised migration on PostgreSQL 17 during implementation. No project database was modified.

## 2026-11-06 baseline

Executed on 2026-11-06. Project dependencies and installed Django apps were not changed. A disposable copy of the proposed `meals` models, the existing accounts/auth models, and synthetic records were used in `/tmp`. No migrations were applied to the project's database.

| Check | Result |
|---|---|
| OpenAPI 3.1 specification validator | Passed: 21 paths, 28 operations, 82 component schemas. |
| JSON Schema 2020-12 meta-validation | All component schemas passed. |
| Contract state examples | Decimal zero accepted; null as a numeric value rejected; zero positive portion rejected; unavailable GI cannot carry zero/moderate; accepted suggestion cannot have a null final entry; rejected suggestion can. |
| Mobile typecheck | Full `tsc --noEmit` passed, including all new DTO/domain/service declarations. |
| Mobile lint | ESLint on the three new TypeScript files passed with `--max-warnings 0`. |
| Python style | Ruff check and format check passed using `server/pyproject.toml`. |
| Django ORM | Django 5.2.18 system checks passed; migrations generated with existing accounts dependency and applied in the disposable database. |
| PostgreSQL schema | pg_trgm, native enum prelude, generated ORM schema, full constraints overlay and seed fixture loaded successfully. |
| Missingness constraints | Known nutrient with null value rejected; serving without either g/ml equivalence rejected. |
| Immutability constraints | Late nutrient insertion into sealed source rejected; unsealed meal revision commit rejected; saved revision overwrite rejected; late ingredient insertion rejected. |
| Tenant foreign keys | Cross-tenant ingredient insertion rejected by the tenant/revision composite foreign key. |
| Row security | Non-superuser/non-BYPASSRLS role saw only its tenant's meals; without a tenant setting it saw zero meals. |
| GTIN | Leading-zero GTIN-14 test accepted with correct check digit and rejected with incorrect digit. |

The temporary database engine available here was PostgreSQL **18.6**; Compose targets **17**. The design uses established SQL features, but repeat migration/constraint checks on PostgreSQL 17 before promotion. The installed Node runtime was 20.18, below the repository's declared supported runtime; typecheck/lint passed, but repeat standard CI on its supported Node version. Temporary validation packages were installed outside the project.

These checks validate the contract and schema behavior exercised, not an implemented REST API, nutrition adapter, S3 integration, processor policy, worker, clinical algorithm or performance claim. Future acceptance gates are listed in README.md. Fineli's machine-readable Swagger document could not be retrieved; its documented API routes, live sample payload and component catalogue were inspected. FDC's official machine-readable specification and linked data-type/licence documentation were inspected. Research caveats and exact sources are in providers.md.
