# HTTP API smoke tests

The Postman collections exercise the running Django API with synthetic accounts and data. They complement the PostgreSQL-backed pytest suite and mobile transport tests. Both use bearer authentication and the same REST endpoints as the app; no Postman cloud account, Fineli API access or catalogue import is required to run the collections locally.

| File | Coverage |
| --- | --- |
| `veriwell-glucose-api.postman_collection.json` | Identity, tags, glucose conversion/CRUD/filtering, validation and tenant isolation. |
| `veriwell-meals-api.postman_collection.json` | Food catalogue/custom foods, nutrition previews, meal lifecycle/history, concurrency, idempotency, preferences, ownership and soft deletion. |
| `veriwell-api-test.postman_environment.json` | Shared isolated-test origin `http://localhost:8001/api/v1` and synthetic password. |
| `veriwell-local.postman_environment.json` | Existing environment for manual development-API requests on port 8000. |

## Isolated runtime

Collection runs create accounts and immutable historical data. The API has no account-erasure endpoint; deleting meals/custom foods hides them but does not purge history. The example API-test Compose project uses a separate database volume and port from the regular development backend.

From the repository root:

```bash
docker compose -p veriwell-api-test --env-file .env.api-test.example up --build -d
docker compose -p veriwell-api-test --env-file .env.api-test.example exec -T -e DATABASE_USER=veriwell_api_test -e DATABASE_PASSWORD=veriwell-api-test-only web python manage.py migrate --noinput
docker compose -p veriwell-api-test --env-file .env.api-test.example exec -T db psql -v ON_ERROR_STOP=1 -U veriwell_api_test -d veriwell_api_test < server/postgres/grant-local-app-privileges.sql
```

The API serves requests through the regular restricted `veriwell_app` role. The bootstrap role above is used only for migrations/grants. The example env file contains disposable local credentials. No Fineli import is needed: the meal collection creates its own private custom foods and selects only the user-entered source for searches.

## Postman application

Import the desired collection and `veriwell-api-test.postman_environment.json`. Select that environment and run the **whole collection in order** through Collection Runner. Requests depend on IDs, tokens, source revisions, cursors and ETags from earlier responses. Running only a later folder requires the corresponding setup state.

Each meal run generates fresh email addresses, names, entry IDs and idempotency keys. It resets its collection state, uses a separate account to test ownership and logs both accounts out at the end. Tokens remain run state rather than checked-in credentials. Cleanup soft-deletes active resources; accounts, source history and meal revisions remain in the disposable database.

The collection assumes the seeded default providers: Fineli and user-entered are enabled, FDC is disabled, and no barcode-capable provider is enabled. It verifies the explicit barcode-unavailable response rather than requiring an external provider. Imported Fineli data can be explored separately through `/foods?sources=fineli&q=...`.

## Meal scenarios

| Folder | Assertions |
| --- | --- |
| Authentication and reference data | Missing authentication, account setup, source capabilities, nutrient definitions, symptoms and default preferences. |
| Private custom foods and catalogue paging | Validation, missing versus zero, private food creation/detail, stable source IDs, custom/search cursors and barcode errors. |
| Preview calculations and input validation | Editable original portion defaults, final overrides, macro weight percentages, kJ/kcal, unavailable GI, no preview writes, partial totals and rejected unsupported inputs. |
| Meal creation, idempotency and history | Required keys, exact replay, payload mismatch, incomplete saves, time boundaries, pagination, ETags, append-only edits and original-response replay after edits. |
| Today overview | Whole-day carbohydrate totals, bounded log feed, absent source status and user-entered/cleared daily limits. |
| Source revisions and display preferences | Source updates, old pinned source reads, independent display choices, unchanged saved values, source deletion and explicit frozen-snapshot reuse. |
| Account isolation | Foreign list/detail/edit/delete/history, source visibility, private search, cursor ownership, idempotency scope and independent preferences. |
| Soft deletion and token cleanup | Hidden deleted resources/history, repeat-delete behavior, blocked replay after deletion, empty active lists and logout. |

Assertions check exact expected statuses/error codes, decimal strings and known totals, relevant response headers, stable identities and absence of cross-account data. They do not treat a successful status alone as proof of a correct calculation. They are not a load test or a replacement for database constraint tests.

## Command-line execution

[Newman](https://learning.postman.com/docs/collections/using-newman-cli/newman-options) runs the same exported collection without a Postman account. For example, with Newman available:

```bash
newman run server/postman/veriwell-meals-api.postman_collection.json \
  -e server/postman/veriwell-api-test.postman_environment.json --bail
newman run server/postman/veriwell-glucose-api.postman_collection.json \
  -e server/postman/veriwell-api-test.postman_environment.json --bail
```

An alternative without a project dependency is `npx --yes newman@6.2.1 run ...`. A failing request/assertion exits nonzero; `--bail` stops at the first failure. Environment baseUrl overrides the collection default. Avoid exporting run variables or full response reports into source control, because they include live test tokens and retained request data.

Normal application throttles stay enabled. Registration is limited per IP and rapid repeated runs can return 429. Restarting only the disposable project's `web` service clears its process-local throttle cache between verification runs; this does not change application limits or reset the database. A fresh collection run does not reuse credentials or idempotency keys from a previous run.

To remove this test project and **its** database volume:

```bash
docker compose -p veriwell-api-test --env-file .env.api-test.example down --volumes
```

The regular `veriwell` project's services and data are independent of that cleanup.
