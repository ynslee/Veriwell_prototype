# Meal logging

Meal logging has a Django REST API, a local food catalogue and a mobile manual logging flow backed by shared transport, services and query hooks. Foods, portions, meals, revisions and preferences live in the existing PostgreSQL database. Compose starts that database and the API; no separate nutrition database or worker service is required.

## Data flow

```mermaid
flowchart LR
    ZIP[Official Fineli ZIP] --> Import[Validated CSV importer]
    Import --> Foods[(Versioned food catalogue)]
    Custom[Private custom foods] --> Foods
    Foods --> Search[Search and pinned food detail]
    Search --> Draft[Client meal draft]
    Draft --> Preview[Pure portion and nutrition calculation]
    Preview --> Save[Transactional save with idempotency key]
    Save --> History[(Immutable meal revisions and snapshots)]
```

Search returns local identities and immutable source revision IDs. A draft pins those revisions, a measured or defined portion, descriptive cooking metadata and simple symptoms. Preview calculates without saving a meal. Save freezes ingredients, nutrients, portion evidence and source provenance; later source imports do not change saved nutrition. Edits append revisions, and deletion hides the aggregate while retaining history.

Macro percentages use the weight of available carbohydrate, protein and fat. Unknown values remain distinct from zero. Glycaemic index is unavailable. Fineli's food-specific portion masses can prefill the UI and be overridden per ingredient without changing the shared definition.

## References

| Document | Contents |
| --- | --- |
| [Data model and calculations](model.md) | Entities, ownership, immutability, Decimal calculations and snapshot rules. |
| [REST API](api.md) | Implemented endpoints, request conventions, idempotency, ETags and error semantics. |
| [Food providers](providers.md) | Local Fineli import, nutrient mappings, provenance and optional FDC adapter. |
| [Mobile integration](client.md) | Implemented transport, services, schemas, hooks and account lifetimes. |
| [Operations and verification](operations.md) | Compose persistence, migrations, source imports, maintenance and checks. |
| [Postman collections](../../server/postman/README.md) | HTTP-level meal lifecycle and ownership tests. |

## Source of truth and boundaries

[server/meals/models.py](../../server/meals/models.py) and [migrations](../../server/meals/migrations/) define the installed schema. [server/meals/contract.json](../../server/meals/contract.json) is the canonical meal wire contract used by runtime validation, OpenAPI publication and generated mobile Zod schemas. `/api/schema/` includes the meal operations; `/api/docs/` renders them. The documentation describes that implementation rather than maintaining a second ORM or OpenAPI definition.

Manual meal screens use the authenticated API; the login-free mock mode uses the same service contract. Camera/gallery capture and temporary local preview are available on the frontend. Authenticated users can explicitly [upload photos to their account](../image-uploads.md); uploaded IDs attach when the meal is saved and photos display in meal details. Meal deletion erases those objects; image recognition remains deferred; mock mode separately offers labelled analysis using fixed sample ingredients. Up to 10 owned image IDs are accepted; nonempty analysis-review inputs remain rejected. Barcode lookup exists as a provider boundary, but no barcode-capable provider is enabled by default. Logging is descriptive; it provides no dosing or clinical recommendation. Soft deletion is not account erasure, and the identity API has no export/erasure workflow.
