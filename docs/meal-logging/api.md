# Meal REST API

All routes below use `/api/v1`, without trailing slashes, and require bearer authentication. IDs are UUIDs. Ownership comes from the authenticated AccountProfile. Requests and responses use snake_case; decimal values are strings, instants carry UTC offsets and responses normalize instants to UTC.

The executable contract is [server/meals/contract.json](../../server/meals/contract.json). Runtime JSON Schema validation, published OpenAPI 3.1 and generated mobile Zod schemas derive from it. `/api/schema/` and `/api/docs/` describe the installed endpoints.

## Resources

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/food-providers` | Provider availability and capabilities. |
| GET | `/nutrient-components` | Current nutrient definitions and units. |
| GET | `/foods` | Public/private-visible catalogue search with `q`, optional `sources`, `locale`, `preparation`, `limit`, `cursor`. |
| GET | `/foods/{id}` | Current source revision or explicit `source_record_id`. |
| GET | `/foods/barcode/{gtin}` | Validated GTIN lookup through enabled barcode providers. |
| GET, POST | `/custom-foods` | Owned custom-food listing/creation. |
| GET, PATCH, DELETE | `/custom-foods/{id}` | Owned source editing and soft deletion. |
| POST | `/meal-previews` | Portion/nutrition calculation without saving a meal. |
| GET, POST | `/meals` | Owned meal history and idempotent creation. |
| GET, PATCH, DELETE | `/meals/{id}` | Current revision, append-only edit and soft deletion. |
| GET | `/meals/{id}/revisions` | Revision metadata and frozen meals. |
| GET | `/meals/{id}/revisions/{revision}` | One historical revision. |
| GET | `/symptoms` | Stable symptom codes; `include_retired=true` includes retired entries. |
| GET, PUT | `/me/nutrition-display-preferences` | Account-owned display choices with revision checking. |

Lists return `items` and `next_cursor`. Limits range from 1 to 100. Meal lists order by logging time descending and support inclusive `from` and exclusive `to`. Custom foods order by creation time descending; revision lists by revision number descending. Signed cursors bind account, route and filters. Food search additionally materializes up to 500 results into an owned ten-minute session and returns `partial` plus `provider_failures`.

## Drafts, preview and creation

A meal draft contains name, logging instant/timezone, meal type, notes, symptom answer/selection and at least one ingredient. Each ingredient supplies a stable client `entry_id`, pinned `source_record_id`, portion, cooking metadata and origin (`manual_search`, `custom` or a supported barcode match). Custom origin must match a private custom food. The `image_ids` array accepts up to 10 unique owned live images; each image belongs to one meal. Analysis-review arrays must remain empty. Meal deletion erases current and historical image attachments; storage failure returns 503 with cleanup work retained for retry.

Preview returns ingredients and nutrition without writing a meal. Save requires an `Idempotency-Key` of 1–128 letters, digits or `. _ : -`. The transaction creates the meal, sealed revision, snapshots, derivation, audit event and replay response together. Success is 201 with Location and a quoted integer ETag.

New meals and changes to `logged_at` must fall on or after the UTC calendar date
five years ago. The cutoff day is inclusive. On February 29 it falls on February
28 if the earlier year has no leap day. An edit may retain a saved older timestamp.

The same account/key and exact payload replay the original 201 response for 24 hours, including after an edit. Reusing that key with a different payload returns `409 IDEMPOTENCY_MISMATCH`. Replaying after deletion returns `409 RESOURCE_DELETED`. A caller retrying an uncertain save retains the original payload and key.

## Updates and deletion

Meal/custom-food mutations and preference updates require the quoted current revision in `If-Match`, such as `"1"`. Missing preconditions return `428 PRECONDITION_REQUIRED`; stale revisions return `412 REVISION_CONFLICT`. A successful edit returns the new ETag. Missing, foreign or hidden resources return 404 without disclosing another account's records.

Meal PATCH copies omitted fields from the current snapshot. Supplied ingredient/symptom arrays replace their previous arrays. An ingredient can explicitly reuse its current snapshot through `{ "entry_id": "<uuid>", "reuse_snapshot": true }`; it cannot reuse another meal's entry. Edits append immutable revisions. A custom-food edit creates a new source revision but does not change previously saved meals.

DELETE returns 204 and soft deletes the meal or custom food. Repeated deletion is idempotent. Deleted meals and their revision endpoints are hidden from ordinary reads; deletion is not physical erasure.

## Error and availability semantics

Errors use `{ "error": { "code", "message", "details" } }`. Malformed JSON returns 400, missing authentication 401 and domain/schema validation 422. Unsupported volume conversion returns `PORTION_CONVERSION_UNAVAILABLE`; a provider failure returns 503 when it prevents a useful result. A configured local-only Fineli search with no match returns a complete empty page rather than calling the remote API.

No barcode provider is enabled by default, so barcode lookup returns `BARCODE_PROVIDER_UNAVAILABLE`. Source failures and unknown nutrients are explicit; the API does not fabricate a barcode match or nutrition values. Responses containing health data use `Cache-Control: private, no-store`. GET requests do not require If-Match.
