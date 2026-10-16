# VeriWell backend foundation

This directory contains VeriWell's Django ASGI service, PostgreSQL-backed
identity API, and development dependencies. Health-data endpoints are added in
later vertical slices.

## Requirements

- Docker Engine and Docker Compose
- Python 3.13+ only if running tooling outside Docker

## Start locally

From the repository root:

```bash
docker compose --env-file .env.example up --build
```

Compose starts PostgreSQL and waits for its `pg_isready` health check before it
starts Django. The application is available at `http://127.0.0.1:8000`.
PostgreSQL stays on the private Compose network; use
`docker compose exec db psql -U veriwell -d veriwell` when direct database
inspection is needed.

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
docker compose exec web pytest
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
docker compose --env-file .env.example exec web python manage.py migrate
docker compose --env-file .env.example exec web pytest
docker compose --env-file .env.example exec web ruff check .
docker compose --env-file .env.example exec web ruff format --check .
docker compose --env-file .env.example exec web mypy .
```

For a fresh local database, the standard Django auth/admin migrations can be
applied with `migrate`. Migration application is explicit rather than hidden in
container startup, so deployment orchestration can run it as a separate release
step.

## Endpoints

- `GET /health/live` reports that the Django process is serving requests.
- `GET /health/ready` additionally checks PostgreSQL and returns `503` if it is
  unavailable.
- `GET /api/schema/` serves the OpenAPI schema.
- `GET /api/docs/` serves Swagger UI for the schema.
- Identity endpoints use the `/api/v1/` prefix. All health-data APIs will require
  authentication.

Health responses contain no database or environment details. Liveness does not
depend on PostgreSQL; readiness runs a single `SELECT 1`.

## Identity API

- `POST /api/v1/auth/register/` accepts `{ "email", "password", "displayName" }`
  and returns the created profile. Emails are trimmed and case-normalized;
  registration uses Django's configured password validators.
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
