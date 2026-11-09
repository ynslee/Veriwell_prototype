# Deterministic meal data flow — implemented scope

Implemented on `feature/meal-logging-deterministic`, 2026-11-09. This phase adds the backend and client data layers, without meal screen components. Photo upload, S3, image/LLM jobs and their endpoints/tables remain deferred. Nonempty image/review inputs are rejected; no placeholder image-analysis implementation runs.

## Operational flow

1. Authenticated clients search the local, user-scoped/public food catalogue. After a Fineli ZIP import, Fineli searches use only the local catalogue, including successful empty results for unmatched queries. Other providers may retrieve and persist bounded results when no stored match exists. Search materializes up to 500 matches into an owned 10-minute session; signed cursors bind account, route and filters. A selected remote source outage is explicit, never an empty successful substitute when every useful source failed.
2. Food details return a pinned immutable source revision, named nutrient definitions, provenance and provider serving definitions. The frontend can prefill a Fineli size and submit an optional explicit total amount override. No shared serving definition changes.
3. `POST /api/v1/meal-previews` validates the full request and uses Decimal arithmetic to resolve portions, ingredient values, complete totals/known subtotals and macro weight percentages. It makes no provider calls and writes no meals. GI remains unavailable.
4. `POST /api/v1/meals` uses a required idempotency key. The meal, sealed revision, per-ingredient/per-nutrient snapshots, derivation, simple symptom selections, audit event and original replay response commit together. A retry returns that original response even after an edit; a deleted aggregate returns RESOURCE_DELETED.
5. Edits/deletes require an ETag revision. Notes-only edits and explicit snapshot reuse preserve old nutrition and portion values even after source updates or soft deletion. Edits append revisions; deletes append a deletion revision and hide the aggregate. The database rejects unsealed commits, updates of sealed history and late child insertion. Composite foreign keys and RLS enforce account ownership.
6. Display preferences persist ordered component choices and toggles. They do not mutate saved calculations; the stored energy display represents the saved rendering, with canonical ENERC available for future display-unit formatting. The UI should apply current preferences to the frozen values without writing them back.

The installed schema has only deterministic tables. `docs/meal-logging/django/` remains the broader design reference; actual deployable migrations are in `server/meals/migrations/`. Runtime validation, published OpenAPI 3.1 and generated client Zod schemas use `server/meals/contract.json`. The full design OpenAPI also retains future photo endpoints; use `/api/schema/` to inspect what actually runs.

## Backend and client entry points

- `server/meals/{models,services,calculations,catalogue,views}.py`: catalogue revisions, Decimal calculations and transactional CRUD.
- `server/meals/providers/`: provider protocol, metadata-selected adapter factory, Fineli/FDC mappings. New adapters use a dotted `adapter_key` in a seed row; core meal tables have no provider enum.
- `server/meals/schema.py`: includes the same canonical wire schemas in the existing schema endpoint, under MealContract component names.
- `mobile/features/meals/api/mealApi.ts`: bearer auth, one explicit 401 refresh replay, abort/timeout handling, schema validation, ETags and stable save keys. Uncertain network writes are not retried automatically.
- `mobile/features/meals/services/`: explicit wire/domain mapping preserves decimal strings, nulls, provenance and opaque metadata keys. `MealDataService` exposes only this phase's operations.
- `mobile/features/meals/hooks/useMeals.ts`: account-scoped queries/mutations and mounted credential leases. Old account backends cannot refresh into a later mounted account. Use the existing AppQueryProvider per account, which clears its memory cache on unmount.

## Running migrations and grants

The implementation was tested against isolated PostgreSQL 17 databases. On 2026-11-09, the two additive meal migrations and runtime grants were also applied to the local `veriwell` development database for the Fineli bulk catalogue. To reproduce setup in another local environment, use the existing project's migration role, then reapply runtime grants. For the repository's example local credentials, from the repository root:

```bash
docker compose --env-file .env.example exec -e DATABASE_USER=veriwell -e DATABASE_PASSWORD=veriwell-local-only web python manage.py migrate
docker compose --env-file .env.example exec -T db psql -U veriwell -d veriwell < server/postgres/grant-local-app-privileges.sql
```

The updated grants give runtime SELECT/INSERT on immutable data and only column-level UPDATE(sealed_at) during construction. They do not grant general mutation of saved snapshots or worker/erasure privileges. The existing auth/glucose grants can still run before the meal tables exist.

## Provider setup and limits

Fineli is enabled in initial metadata. FDC is opt-in: configure server-only `FDC_API_KEY` (Compose now forwards it), then enable its provider metadata with the migration/administration role. No API key enters client code or URLs returned to the client. User-entered foods are private. No commercial provider or Open Food Facts integration has been selected/enabled by this phase.

Fineli uses the official bulk CSV archive for the proof of concept. Direct HTTP requests from this execution environment received Cloudflare browser challenges (403), including the ZIP endpoint. Obtain the ZIP through normal supported access and supply it to the import command below. THL registration/API access can be revisited later; the importer needs no API credentials. Nordic barcode coverage/licensing remains a separate integration gate.

The Fineli CSV importer maps energy, protein, fat, available carbohydrate, by-difference carbohydrate, dietary fibre (`FIBT` → `FIBTG`), sugar and sodium by explicit component codes and checked units. It preserves all source component rows in raw provenance; the current core dictionary exposes eight components. `FIBC`/`FIBINS` are not substituted for `FIBT`, salt is not relabelled as sodium, and CHOCDF is not substituted for CHOAVL. Energy stays in kJ; existing calculations convert to kcal. Blank or absent values remain missing; explicit zeros remain zero, with a flag that legacy source zeros may represent missing data. Source method/acquisition codes and decimal-comma tokens are retained. Nutrient values remain on the source 100 g basis; EDPORT is retained without applying an additional edible-weight multiplier. Food-specific PORTS/PORTM/PORTL and household masses are immutable defaults editable only within a meal entry. PROCESS remains the original preparation code.

The retained API adapter maps reviewed keyed energy, protein, fat, available carbohydrate, sugar and `units` weights; it never guesses positional `data[]` ordering. The FDC adapter supports reviewed full-detail mappings and explicitly mass-based Branded servings; uncertain liquid bases and unmapped energy variants remain unsupported/missing.

Stored matches remain local and source age is visible through retrieval metadata; refresh is explicit in this phase. The initial remote search batch is bounded to five foods per provider. There is no background refresh scheduler or guarantee of exhaustive upstream pagination. Default display percentages are unavailable where available carbohydrate is missing.

### Fineli ZIP import

Run with the trusted import/migration role after applying migrations. ZIPs do not need a `.zip` filename extension. The local archive supplied on 2026-11-09 is release **20.0**: 1,954,388 compressed bytes, 11,057,549 uncompressed bytes, 74 component definitions, 4,238 food metadata rows, 4,232 nutrient-bearing foods, and 20,043 portion rows. Six foods with no nutrient rows are reported and skipped. The release is read from `descript.txt`; the download date is not treated as the dataset release date.

```bash
python manage.py import_fineli /path/to/fineli.zip --retrieved-at 2026-11-09T12:55:36+02:00 --dry-run
python manage.py import_fineli /path/to/fineli.zip --retrieved-at 2026-11-09T12:55:36+02:00
```

Use the archive's actual download timestamp. `--locale fi|sv|en` selects the stored default display language; all three names remain searchable. The parser reads bounded ZIP members in memory without extracting paths, validates semicolon CSV/Windows-1252 text, relationships, duplicate identities, component units and decimal values. Dry runs validate every imported item without writing. Imports commit atomically and set `FoodProvider.cache_policy.lookup_mode=local` only on success. This setting preserves search capability while preventing upstream requests on unmatched Fineli queries.

Reimporting the identical archive, locale and mapping creates no new source revisions. Changed archives append revisions under the same Fineli food identities; existing saved meals retain their old snapshots. Each revision pins the archive SHA-256, component catalogue hash, release and original per-food source rows. A changed archive checksum deliberately creates new revisions even for foods whose values did not change. Imports do not remove previously stored foods absent from a later archive. Refresh manually for the proof of concept; no scheduler, extra service or client-side archive parser is required. API access can later feed the same catalogue and snapshot flow; administrators can remove the local lookup policy if they choose to enable remote lookup.

For the supplied archive with the local Compose setup, copy it into the backend container, then run the command using the example migration role:

```bash
docker compose --env-file .env.example cp tempdocs/Fineli_Rel20__74_ravintotekij__ web:/tmp/fineli.zip
docker compose --env-file .env.example exec -e DATABASE_USER=veriwell -e DATABASE_PASSWORD=veriwell-local-only web python manage.py import_fineli /tmp/fineli.zip --retrieved-at 2026-11-09T12:55:36+02:00
```

Do not commit the downloaded ZIP, database exports or temporary extraction files.

### Recorded JSON imports

Operators can also import saved official **full-detail JSON**, without requiring a live request:

```bash
# Run inside the backend environment with the trusted import/migration role.
python manage.py import_foods fineli /path/to/full-details.json --locale fi --retrieved-at 2026-11-09T10:00:00Z
```

Use the payload's actual retrieval timestamp; the import time is separately recorded in created_at. The command validates and atomically imports an object or up to 500 objects. Identical payload/mapping revisions are deduplicated; changed source values append a new revision. Retained raw JSON is canonically hashed, with numeric source tokens preserved as decimal strings and package metadata retained alongside it; this is not a hash of HTTP transfer bytes.

Run `python manage.py prune_meal_state` with a trusted maintenance role to remove expired search sessions and 24-hour replay responses. RLS still applies; an ordinary unscoped app connection cannot prune other users. Arrange this within the chosen deployment maintenance mechanism. Account export/erasure, retention approval and processor/clinical approvals remain the previously documented release work; soft meal deletion is not erasure.

## Validation and reproduction

Backend tests use the repository's standard pytest/Docker setup. Client checks, from `mobile/`:

```bash
npm run typecheck
EXPO_PUBLIC_USE_MOCKS=false npm run test:jest -- features/meals integration/authenticatedGlucose.test.ts
python3 scripts/generate-meal-schemas.py --check
```

Regenerate client schemas with `python3 scripts/generate-meal-schemas.py` after updating the backend contract. The generator uses the Python standard library.

`mobile/scripts/check-meal-data-flow.ts` exercises the real TypeScript auth/API/service stack against an explicitly isolated local Django server at port 18029. It creates only synthetic accounts and data, checks preview/save/replay, source mutation/deletion, snapshot reuse, edit history, conflict handling, preferences and cross-account isolation, and finally soft-deletes the meal. It refuses other origins; do not point a test at a user database. Run it from `mobile/` with:

```bash
MEAL_API_TEST_URL=http://127.0.0.1:18029 ./node_modules/.bin/tsx scripts/check-meal-data-flow.ts
```

See validation.md for executed checks and remaining repository-wide baseline issues.
