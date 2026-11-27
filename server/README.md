# VeriWell backend foundation

This directory contains VeriWell's Django ASGI service, PostgreSQL-backed
identity and glucose APIs, and development dependencies.

See [observability](../docs/observability.md) for the optional local telemetry stack,
JSON logs, trace correlation, Sentry EU, sampling, and worker lifecycle.

## Requirements

- Docker Engine and Docker Compose
- Python 3.13+ only if running tooling outside Docker

## Start locally

From the repository root:

```bash
docker compose --env-file .env.example up --build
```

Compose starts PostgreSQL and waits for its `pg_isready` health check before it
starts Django. The application is available at `http://127.0.0.1:8000` (or the
configured `API_HOST_PORT`).
For Expo web, `CORS_ALLOWED_ORIGINS` in the root `.env.example` permits the two
default local origins on port 8081. Add the exact origin if Expo chooses another
port; credentials and wildcard origins are disabled. Native iOS/Android requests
do not use browser CORS.
PostgreSQL stays on the private Compose network; use
`docker compose exec db psql -U veriwell -d veriwell` when direct database
inspection is needed.

For Expo language testing, first [register a supported local translation manifest](../docs/i18n-backend-contract.md#testing-remote-translations-locally-with-expo).
Without one, remote language bundles contain no keys and the app falls back to English,
even when the locale JSON files are translated.

The web container connects as `veriwell_app`, a `NOSUPERUSER NOBYPASSRLS` role.
PostgreSQL's bootstrap `POSTGRES_USER` is reserved for migrations and local
administration. The test role alone has `CREATEDB`, allowing pytest to create
its temporary PostgreSQL database. Example role passwords are disposable local
credentials.

To override local settings, copy `.env.example` to `.env`, edit it, and run
`docker compose --env-file .env up --build`. The example values are only for
local development. Do not commit `.env` or use its credentials in a shared
environment.

The development database is persisted in a named volume. Back up PostgreSQL
before removing or replacing that volume. The dump contains personal data once
the app stores it, so keep it private and out of source control:

```bash
docker compose exec -T db pg_dump -U veriwell -d veriwell -Fc > veriwell-local.dump
```

After starting a fresh local database, restore the dump into its empty
`veriwell` database and verify the resulting service with the test suite. The
`--clean` option drops objects represented in the dump, so use this only against
that fresh local database:

```bash
docker compose exec -T db pg_restore -U veriwell -d veriwell --clean --if-exists < veriwell-local.dump
docker compose exec -e DATABASE_USER=veriwell_test -e DATABASE_PASSWORD=veriwell-test-local-only web pytest
```

Keep an additional copy of the dump outside the machine for data you cannot
recreate. This is a local development recovery procedure, not a production
backup policy; production needs protected off-site copies, retention rules, and
scheduled restore drills.

To stop services while keeping data:

```bash
docker compose down
```

## Migrations and checks

Run commands from the repository root:

```bash
docker compose --env-file .env.example exec -e DATABASE_USER=veriwell -e DATABASE_PASSWORD=veriwell-local-only web python manage.py migrate
docker compose --env-file .env.example exec -T db psql -U veriwell -d veriwell < server/postgres/grant-local-app-privileges.sql
docker compose --env-file .env.example exec -e DATABASE_USER=veriwell_test -e DATABASE_PASSWORD=veriwell-test-local-only web pytest
docker compose --env-file .env.example exec web ruff check .
docker compose --env-file .env.example exec web ruff format --check .
docker compose --env-file .env.example exec web mypy .
```

Migrations are explicit rather than hidden in container startup. Run them with
the bootstrap administrator as a release step, then grant the runtime role the
specific table access used by this application. The test role owns its separate
PostgreSQL test database and synthetic accounts; pytest removes that database
after the run.

For an existing local volume, run the idempotent role bootstrap once after
starting PostgreSQL, then apply migrations and grants as above:

```bash
docker compose --env-file .env.example exec -T db psql -U veriwell -d veriwell < server/postgres/init/01-local-roles.sql
```

## Backend integration tests

Use the existing Compose services with a separate project and disposable credentials:

```bash
docker compose --project-name veriwell-tests --env-file .env.test.example -f compose.yaml -f compose.test.yaml run --build --rm web pytest
```

This starts a separate PostgreSQL 17 volume and runs pytest as `veriwell_test`,
a `NOSUPERUSER NOBYPASSRLS CREATEDB` role. Django creates and removes a temporary
test database. The migration smoke test creates and removes an additional empty
database, applies every migration and the runtime grants, and checks the resulting
reference data, enums, triggers and tenant protections. SQLite, superuser test
connections and `--no-migrations` are rejected rather than silently weakening checks.

To run one behavior, append its node ID after `pytest`:

```bash
docker compose --project-name veriwell-tests --env-file .env.test.example -f compose.yaml -f compose.test.yaml run --rm web pytest tests/test_auth_flows.py::test_user_cannot_revoke_another_accounts_refresh_token
```

With dependencies and a reachable PostgreSQL test role configured through environment
variables, the equivalent host command is `cd server && pytest`. `.env.test.example`
is consumed by Compose; pytest does not load dotenv files automatically.

Shared factories create synthetic identities with hashed passwords. Shared clients
log in through the JWT endpoint. Food/meal helpers use the actual HTTP API and
validate responses against the meal contract. Every test gets isolated database
state and throttle-cache state; transaction tests restore migration reference rows
through the shared `meal_reference_data` fixture. Concurrency tests use separate
connections and explicit barriers, with bounded database waits.

The GitHub Actions backend job runs these same tests against PostgreSQL 17 and
bootstraps the same non-superuser role. No provider credentials are required.

Stop the isolated project's containers while preserving its volume with:

```bash
docker compose --project-name veriwell-tests --env-file .env.test.example -f compose.yaml -f compose.test.yaml down
```

## Endpoints

Translation delivery and release-key tracking are documented in
[`../docs/i18n-backend-contract.md`](../docs/i18n-backend-contract.md).
The public translation endpoint uses `/v1/translations/{lang}`; CI release
registration and key usage use `/v1/i18n/releases` and `/v1/i18n/keys`.
The Docker build context is the repository root so locale assets can be packaged.
For Python tooling outside Docker, first run `npm run i18n:server-assets` in `mobile/`.

- `GET /health/live` reports that the Django process is serving requests.
- `GET /health/ready` additionally checks PostgreSQL and returns `503` if it is
  unavailable.
- `GET /api/schema/` serves the OpenAPI schema.
- `GET /api/docs/` serves Swagger UI for the schema.
- Identity, glucose and meal endpoints use the `/api/v1/` prefix and require bearer
  authentication, except registration and token endpoints.

Health responses contain no database or environment details. Liveness does not
depend on PostgreSQL; readiness runs a single `SELECT 1`.

## Identity API

- `POST /api/v1/auth/register/` accepts `{ "email", "password", "displayName" }`
  and returns the created profile. Emails are trimmed and case-normalized;
  email syntax and Django's configured password validators are checked. Email
  ownership verification is not part of the current MVP; see the auth TODO in
  `accounts/serializers.py` before expanding registration for production use.
- `POST /api/v1/auth/token/` accepts `{ "email", "password" }` and returns a
  short-lived bearer access token plus a rotating refresh token. Login failures
  use one generic response so they do not reveal whether an email is registered.
- `POST /api/v1/auth/token/refresh/` accepts `{ "refresh" }`, revokes the
  presented refresh token, and returns its replacement and a new access token.
- `POST /api/v1/auth/logout/` requires bearer authentication and `{ "refresh" }`;
  it revokes that account's refresh token. Clients should remove their local
  tokens after logout. Access tokens expire within five minutes.
- `GET` and `PATCH /api/v1/me/` retrieve or update only the authenticated user's
  profile. Supported fields are `displayName`, `preferredGlucoseUnit`
  (`mmol/L` or `mg/dL`), and an IANA `timezone`. Email changes are not supported
  by this endpoint.

The Django built-in user model remains the identity authority. A one-to-one
profile stores normalized email and VeriWell preferences. This avoids replacing
the user model after the foundation's auth migrations were applied. Mobile
clients should store refresh tokens in platform-protected secure storage and
send access tokens as `Authorization: Bearer ...`; this API does not use browser
cookies or session authentication.

Registration, login, refresh, and logout have scoped DRF throttles. The default
throttle cache is process-local, so it is a per-process guard only. Before
running multiple production workers, enforce shared rate limits at the ingress
or configure a shared cache after selecting that infrastructure. Refresh-token
blacklist records should be pruned periodically with Django's
`python manage.py flushexpiredtokens` command. Email verification, password
recovery, account deletion, and compliance review are outside this identity
foundation.
Password reset is tracked by `TODO(auth)` in `accounts/urls.py`. The
[authentication reference](../docs/mobile-api-auth.md) describes the current
session and account boundaries.

The Expo client registers at `/auth/register`, signs in at `/auth/login`, and
stores only the rotating refresh token in iOS Keychain/Android Keystore. Expo
web keeps it in memory, so a browser reload requires signing in again. The
short-lived access token remains in memory and a rejected request may trigger
one refresh-and-replay; network failures and timeouts never trigger request
retries. Configure `mobile/.env.local` from `mobile/.env.example`, then restart
Expo. For local web access, its default API URL is `http://127.0.0.1:8000`.

### Local Django Admin

The development admin is available at `http://127.0.0.1:8000/admin/`. Create
the first administrator from the repository root:

```bash
docker compose --env-file .env.example exec \
  -e DATABASE_USER=veriwell \
  -e DATABASE_PASSWORD=veriwell-local-only \
  web python manage.py createsuperuser
```

Use the same email for the requested username and email, then sign in to
`/admin/`. The admin add-user form creates both the Django user and its VeriWell
profile in one operation. It normalizes the email and uses it as the API login
username, so the created account can sign in through the mobile API later.
Admin-created users receive Django's normal password validation and hashing.
This one-time command uses the local PostgreSQL bootstrap role because Django
checks `django_migrations` first; the regular `veriwell_app` role intentionally
cannot read migration metadata and should not be granted that access.

The web role has only the extra database grants needed for admin sessions,
account management, and Django's admin audit log. It remains a non-superuser
without `BYPASSRLS`; the admin currently manages identities and profiles only,
not glucose records. Reapply the local grants after updating an existing
database:

```bash
docker compose --env-file .env.example exec -T db psql -U veriwell -d veriwell < server/postgres/grant-local-app-privileges.sql
```

## Glucose and tags API

The glucose/tag contract is in [`../docs/glucose_entries_tags_api_spec.md`](../docs/glucose_entries_tags_api_spec.md).
Implemented resources are:

- `GET`, `POST /api/v1/tags`
- `PATCH`, `DELETE /api/v1/tags/{tag_id}` and
  `POST /api/v1/tags/{tag_id}/restore`
- `GET`, `POST /api/v1/glucose-entries`
- `GET`, `PATCH`, `DELETE /api/v1/glucose-entries/{entry_id}`

Canonical glucose values are stored as PostgreSQL `NUMERIC(8,3)` in `mg/dL`.
Manual API requests accept `mg/dL` or `mmol/L`; the submitted value and unit are
also retained in required `NUMERIC(12,5)` and `VARCHAR(16)` original-value
columns.
`mmol/L` is converted with exact decimal factor 18, then quantized to three
fractional places using `ROUND_HALF_UP`. Inputs with more than two fractional
digits are rejected. Existing measurements keep their canonical values during
the migration. The follow-up migration requires both original-value fields and
stops with an explicit error if old rows lack them; supply the correct source
values or reset the development database before applying it. It does not invent
original source units for old readings.
Context and source use PostgreSQL enum types and matching Django choices.
Device-origin measurements cannot be created, edited, or deleted through the manual API.
Identical manual readings are retained as separate events; the API contract does
not define an idempotency key or duplicate-reading suppression.
Tags are user-owned reusable rows, limited to 30 active tags per account;
archiving retains historical assignments. Tag assignment changes are atomic.

The API returns a signed keyset cursor in `next_cursor`, ordered by
`measured_at DESC, id DESC` for glucose entries and `created_at ASC, id ASC`
for tags. A supplied `from` timestamp is inclusive; `to` is exclusive. Errors
use the documented `error` envelope; serializer/domain validation returns 422,
malformed JSON returns 400, and unavailable user-owned resources return 404.

PostgreSQL enforces tenant policies on glucose entries, tags, and their join
table. Each authenticated request sets a transaction-local account UUID after
authentication. The web container uses `veriwell_app`, which is `NOSUPERUSER
NOBYPASSRLS` and has DML access only to auth, account-profile, token-blacklist,
glucose/tag, translation and meal tables with the specific privileges those
features require. Immutable meal/source history has no general UPDATE/DELETE
grant; construction only permits UPDATE(sealed_at). The bootstrap
administrator bypasses RLS and must be reserved for migrations and trusted
database administration.

## Postman API tests

The [Postman reference](postman/README.md) covers the glucose and meal collections,
the shared isolated-test environment, Compose setup and Newman commands. Meal
coverage includes catalogue paging, deterministic previews, idempotent saves,
revision conflicts, source-history stability, simple symptoms, preferences,
account isolation and soft deletion. Its synthetic custom foods require no
Fineli import or provider credentials.

Collection runs create accounts and retained history, so the documented test
stack uses its own PostgreSQL volume and port 8001. Normal development data stays
in the regular Compose project. The collections supplement the PostgreSQL pytest
suite; they do not replace constraint/RLS tests or establish performance.

## Request concurrency

The service runs through ASGI with Uvicorn. Current DRF endpoints are
synchronous because they perform short, transactional Django ORM work; they
run through Django's ASGI sync bridge rather than calling synchronous database
operations from an async event loop. Health and schema endpoints opt out of
`ATOMIC_REQUESTS` so liveness does not depend on opening a database connection.
No Redis, worker queue, or connection pooler is included before measurements
show a need. Production worker counts must be sized with PostgreSQL connection
limits; this development setup has no load-test results or performance claim.

## Operational notes

- `config.asgi:application` is the deployment entry point. Development Compose
  uses Uvicorn's reload mode; production should run Uvicorn without `--reload`
  behind the chosen TLS-terminating ingress or proxy.
- Database persistent connections are disabled under ASGI. Worker counts and
  database connection limits should be sized together. Add a PostgreSQL pooler
  only after measuring the connection pattern and selecting deployment capacity.
- The root console logger emits timestamp, severity, logger name, and message.
  Do not put credentials or health measurements into log messages.
- This local Compose setup is not a production secret-management, backup, or
  compliance solution. Production backup retention, restore testing, access
  controls, encryption, and regulatory obligations require deployment-specific
  decisions.

## Meal logging

The `meals` app stores the food catalogue, private custom foods, meal revisions,
portion/nutrition snapshots, simple symptoms and display preferences in the same
PostgreSQL database as the rest of the API. Saved revisions are immutable;
conditional edits append history. Creation uses idempotency keys. Meal screens
use the API; [image uploads](../docs/image-uploads.md) are independent account
resources until saved with a meal. Meal details return their image IDs and meal deletion erases their objects; recognition remains unimplemented.

The Fineli catalogue is loaded by the `import_fineli` management command with
its archive path and `--retrieved-at` timestamp; `--dry-run` validates it. Successful import
selects local-only Fineli search, including empty results without remote calls.
The catalogue persists in the existing Compose database volume; imports are
explicit setup/refresh operations, not startup downloads. Optional FDC credentials
remain server-only and its provider is disabled by default.

[Meal documentation](../docs/meal-logging/README.md) covers the data model,
[REST API](../docs/meal-logging/api.md),
[providers](../docs/meal-logging/providers.md),
[mobile layer](../docs/meal-logging/client.md) and
[operations](../docs/meal-logging/operations.md).
`server/meals/contract.json` defines runtime meal validation, published OpenAPI 3.1
schemas and generated client validators. There is no second documentation-only
ORM/schema to apply.

## Today overview

[Today documentation](../docs/today.md) describes the authenticated read-only
`GET /api/v1/today` summary and `GET`/`PATCH /api/v1/me/today-preferences`.
Daily totals cover all local-day records independently of the short log feed.
Carb limits are user-entered and nullable; apply the accounts migration with the
normal migration role. Activity and insulin sources are not connected.
