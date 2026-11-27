# VeriWell system documentation

VeriWell has an Expo/React Native client and a Django REST API backed by PostgreSQL. Authentication, glucose records, reusable tags, translation delivery and deterministic meal logging use the same backend and database. Docker Compose starts the API and database; the database volume retains application data and the imported food catalogue.

```mermaid
flowchart LR
    UI[Components] --> Hooks[Hooks and account-scoped queries]
    Hooks --> Services[Feature services]
    Services --> API[Validated HTTP clients]
    API --> Django[Django REST API]
    Django --> PG[(PostgreSQL)]
    Import[Fineli ZIP import] --> PG
```

## Architecture and contracts

| Reference | Contents |
| --- | --- |
| [Mobile architecture](../mobile/README.md#architecture) | Feature boundaries, UI composition, styling and data access. |
| [Authentication and API access](mobile-api-auth.md) | Session lifecycle, token storage, request recovery, account boundaries and development networking. |
| [Glucose mobile architecture](glucose_mobile_architecture.md) | Form/service/API responsibilities, account-scoped queries and precision. |
| [Glucose and tags contract](glucose_entries_tags_api_spec.md) | Implemented glucose/tag resources and validation. |
| [Today overview](today.md) | Local-day summary, glucose/meal logs, widget calculations and daily carb limits. |
| [Meal logging](meal-logging/README.md) | Food catalogue, immutable meal revisions, calculations, client integration and operations. |
| [Image uploads and scaling decision](image-uploads.md) | Multipart API, private storage, validation, mobile upload flow, and the future presigned alternative. |
| [Localisation architecture](i18n-architecture.md) | Language resolution, bundled English, remote bundles, cache and key ownership. |
| [Translation backend contract](i18n-backend-contract.md) | Bundle endpoints, release manifests, ETags and supported-release key retention. |
| [Design system](design-system.md) | Components, visual tokens and UI conventions. |
| [Backend operations](../server/README.md) | Compose, migrations, database roles, health checks and API setup. |
| [Observability](observability.md) | Local telemetry stack, tracing, privacy, opt-out, Sentry EU, and deployment checks. |
| [Postman API tests](../server/postman/README.md) | Isolated HTTP smoke tests for glucose and meals. |

## Sources of truth

Django models and migrations under `server/` define the deployed database. `/api/schema/` describes the installed REST API; `/api/docs/` renders it. Meal request validation, published meal schemas and generated mobile Zod schemas share [server/meals/contract.json](../server/meals/contract.json).

Mobile features keep components, hooks, services, transport and schemas separate. The API remains authoritative for ownership, persistence and canonical calculations. Query caches include account identity and are discarded when accounts change. Translation caches contain public resources and have a separate lifecycle.

Meal screens use backend data layers. Images use private object storage, attach to one owned meal, display in its details, and are erased when that meal is deleted. Recognition remains unimplemented. Glucose settings and some other prototype features still use local persistence; their presence in the UI does not imply a backend endpoint. Feature-specific references describe those boundaries.
