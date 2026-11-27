# Meal operations and verification

## Runtime and storage

The meals app runs in the regular Django backend and uses the existing PostgreSQL database. The local Fineli catalogue, accounts and meals share the Compose `postgres_data` volume. Regular Compose startup restores access to persisted data; it does not redownload Fineli or import archives. A fresh empty volume requires explicit migrations, runtime grants and catalogue import.

Schema definitions live in `server/meals/models.py` and `server/meals/migrations/`. The migration overlay installs PostgreSQL enums, pg_trgm, tenant policies, composite foreign keys and immutable-history checks. Normal startup does not run migrations. From the repository root, the example development setup uses:

```bash
docker compose --env-file .env.example up --build -d
docker compose --env-file .env.example exec -e DATABASE_USER=veriwell -e DATABASE_PASSWORD=veriwell-local-only web python manage.py migrate
docker compose --env-file .env.example exec -T db psql -U veriwell -d veriwell < server/postgres/grant-local-app-privileges.sql
```

These credentials are local examples. Runtime `veriwell_app` remains NOSUPERUSER NOBYPASSRLS. Migrations/imports use the trusted database role; the application role intentionally cannot inspect django_migrations or administer provider metadata.

## Fineli ingestion

Supply the official ZIP through supported download access. Archives and local dumps are ignored by Git. The import accepts a filename with or without a `.zip` extension. `--retrieved-at` is the actual download time, distinct from the release in descript.txt; `--locale fi|sv|en` selects the stored default display language while retaining all three searchable names.

```bash
# Inside the backend environment, with the trusted import role:
python manage.py import_fineli /path/to/fineli.zip --retrieved-at <RFC3339-download-time> --dry-run
python manage.py import_fineli /path/to/fineli.zip --retrieved-at <RFC3339-download-time>
```

For Compose, run the following from the repository root after starting the backend and applying the migrations and grants above. Replace `/path/to/fineli.zip` with the downloaded archive's actual path.

The example below uses the actual download time of the development archive: **2026-11-19T12:16:00+02:00**. Use this timestamp only for that archive. If you download another copy, replace it with that copy's actual download time; do not use the time you run the import.

```bash
docker compose --env-file .env.example cp /path/to/fineli.zip web:/tmp/fineli.zip
docker compose --env-file .env.example exec -e DATABASE_USER=veriwell -e DATABASE_PASSWORD=veriwell-local-only web python manage.py import_fineli /tmp/fineli.zip --retrieved-at "2026-11-19T12:16:00+02:00" --dry-run
docker compose --env-file .env.example exec -e DATABASE_USER=veriwell -e DATABASE_PASSWORD=veriwell-local-only web python manage.py import_fineli /tmp/fineli.zip --retrieved-at "2026-11-19T12:16:00+02:00"
```

Continue with the final import only after the dry run succeeds. Once imported, try an ingredient search with at least two characters. Starting Docker alone does not populate the food list; an empty catalogue can leave searches without results. The imported catalogue persists in the database volume across normal restarts, so it does not need to be imported on every startup.

Dry runs validate the complete archive without writes. Successful imports commit all source rows and the local-only lookup policy together. Repeating an identical import creates no source revisions; changed archives append revisions without rewriting saved meals. Refresh is manual; there is no scheduler. The importer does not prune foods missing from later archives. [Provider mappings](providers.md) describe supported values and provenance.

Recorded provider full-detail JSON can also be imported without HTTP:

```bash
python manage.py import_foods fineli /path/to/full-details.json --retrieved-at <RFC3339-retrieval-time> --locale fi
```

That command accepts an object or 1–500 objects and imports the batch atomically. It does not select Fineli local-only mode. Metadata controls optional remote adapters; removing the local lookup policy is an explicit operator choice, independent of the stored catalogue.

## Maintenance

`python manage.py prune_meal_state` removes expired search sessions and 24-hour replay responses using a trusted maintenance role. Unscoped ordinary runtime connections remain subject to RLS. Retention scheduling is outside request handling.

Ordinary meal/custom-food deletion is soft deletion. History, source payloads, notes and symptoms remain stored; no account export/erasure or physical purge workflow is implemented. Database backup/restore follows the [backend operations](../../server/README.md). [Image uploads](../image-uploads.md) use private object storage and create pending analysis jobs. Meal deletion hides all attached images and erases their storage objects, retaining cleanup jobs on storage failure. Retry DELETE or use `purge_image_deletions --owner ACCOUNT_PUBLIC_UUID`; no analysis processor is implemented.

## Verification

Backend tests cover ownership/RLS, sealed-history constraints, calculations, missing values, idempotency, conditional writes, cursors, source updates and bulk import rollback/deduplication. The normal isolated test role creates its own temporary PostgreSQL database. [Postman tests](../../server/postman/README.md) exercise the installed HTTP API against a separate disposable Compose stack without requiring Fineli data.

From `mobile/`:

```bash
npm run typecheck
EXPO_PUBLIC_USE_MOCKS=false npm run test:jest -- features/meals integration/authenticatedGlucose.test.ts
python3 scripts/generate-meal-schemas.py --check
```

The API's canonical contract is `server/meals/contract.json`. Regenerate client schemas with `python3 mobile/scripts/generate-meal-schemas.py` when it changes. The backend publishes those schemas through `/api/schema/`; no second documentation-only OpenAPI or ORM model is maintained.

`mobile/scripts/check-meal-data-flow.ts` connects the real TypeScript auth/API/service layers to an isolated backend at `http://127.0.0.1:18029`. It creates synthetic accounts and exercises source edits/deletion, preview/save/replay, history, conflicts and ownership. It refuses other origins. It is an integration diagnostic, not a production endpoint or load test.
