# Glucose Entries, Contexts, and Tags — Data Model & API Specification

**Status:** Implemented REST contract<br>
**Version:** 1.3<br>
**API base path:** `/api/v1`
**Database:** PostgreSQL  
**Authentication:** Bearer token

## 1. Architecture

The system uses shared relational tables scoped by `user_id`. PostgreSQL Row-Level Security (RLS) enforces tenant isolation for database roles subject to RLS. Backend authorization independently validates ownership. There are no per-user physical tables.

The data model consists of:

- `glucose_entries`: individual blood glucose measurements.
- `glucose_context`: standardized measurement-context enum.
- `glucose_source`: measurement-origin enum.
- `tags`: reusable, user-defined tags scoped to a user.
- `glucose_entry_tags`: many-to-many associations between measurements and tags.

A glucose entry has one context and zero or more tags. A tag can be assigned to multiple glucose entries.

## 2. Data model

### 2.1 `glucose_entries`

| Field | PostgreSQL type | Nullable | Description |
|---|---|---|---|
| `id` | `uuid` | No | Server-generated primary key |
| `user_id` | `uuid` | No | Owner, derived from authenticated identity |
| `glucose_mg_dl` | `numeric(8,3)` | No | Canonical glucose value stored in `mg/dL` |
| `original_value` | `numeric(12,5)` | No | Value submitted by the user or source, before unit conversion |
| `original_unit` | `varchar(16)` | No | Unit associated with `original_value` |
| `measured_at` | `timestamptz` | No | Time measurement was taken |
| `context` | `glucose_context` | No | Standardized measurement context |
| `note` | `text` | Yes | Optional user note |
| `source` | `glucose_source` | No | Measurement origin |
| `created_at` | `timestamptz` | No | Server-generated creation time |
| `updated_at` | `timestamptz` | No | Server-maintained update time |

Constraints:

- `glucose_mg_dl > 0`; API numeric range and precision checks are technical input limits, not clinical validation.
- `measured_at` must be a valid timestamp with timezone.
- `glucose_mg_dl` is canonical and always uses `mg/dL`, independent of display preferences.
- `original_value` and `original_unit` are required for every entry. They preserve the submitted/source value and unit; integrations that receive canonical mg/dL store that value with `original_unit="mg/dL"`.
- `created_at` and `updated_at` are server-maintained.
- The standard endpoint accepts only `source=manual`. The model can represent `device`, but no device-ingestion API is installed.

### 2.2 `glucose_context` enum

| Value | Display label | Meaning |
|---|---|---|
| `fasting` | Fasting | Measurement during fasting |
| `before_meal` | Before Meal | Measurement before eating |
| `after_meal` | After Meal | Measurement after eating |
| `bedtime` | Bedtime | Measurement before sleeping |
| `exercise` | Exercise | Measurement associated with exercise |
| `other` | Other | Context not covered above |

The canonical identifiers are `after_meal` and `bedtime` (not `after_emeal` or `bed_time`).

### 2.3 `glucose_source` enum

| Value | Meaning |
|---|---|
| `manual` | Entered manually by the user |
| `device` | Reserved device-origin records; no ingestion endpoint is installed |

### 2.4 `tags`

| Field | PostgreSQL type | Nullable | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | No | Server-generated primary key |
| `user_id` | `uuid` | No | Owner |
| `name` | `varchar(64)` | No | Display label |
| `normalized_name` | `varchar(64)` | No | Normalized label for uniqueness |
| `created_at` | `timestamptz` | No | Creation time |
| `updated_at` | `timestamptz` | No | Modification time |
| `archived_at` | `timestamptz` | Yes | `NULL` when active |

Rules:

- Tag names are user-defined and reusable.
- Each user may have at most **30 active tags** (`archived_at IS NULL`). Archived tags do not count toward this limit, and their historical associations are retained.
- The 30-tag limit is enforced server-side for tag creation and restoration, with concurrent operations handled atomically to prevent exceeding the limit.
- Names are trimmed and normalized consistently; names differing only by case or surrounding whitespace are duplicates.
- `(user_id, normalized_name)` is unique across active **and archived** tags.
- Renaming a tag updates its label for every associated entry without changing its ID.
- Archiving hides the tag from default selection but retains historical associations and filtering.
- Re-creating an archived name returns a conflict; the archived tag must be restored.

### 2.5 `glucose_entry_tags`

| Field | PostgreSQL type | Nullable | Description |
| --- | --- | --- | --- |
| `user_id` | `uuid` | No | Owner; supports tenant-safe constraints |
| `glucose_entry_id` | `uuid` | No | Measurement reference |
| `tag_id` | `uuid` | No | Tag reference |

- Primary key: `(glucose_entry_id, tag_id)`.
- Foreign keys use `(user_id, glucose_entry_id)` and `(user_id, tag_id)` to ensure both referenced records belong to the same user. Corresponding unique constraints exist on parent tables.
- Deleting a glucose entry removes its association rows; deleting an association never deletes a tag or entry.
- A tag may exist without associations.

## 3. API conventions

- All endpoints require authentication.
- `user_id`, resource IDs, and timestamps are generated or resolved by the server as applicable.
- Identifiers are UUID strings; timestamps are ISO 8601 and returned in UTC.
- The API accepts glucose units `mg/dL` and `mmol/L`; manual request values may have up to two fractional digits. The submitted value and unit are retained in `original_value` and `original_unit`, while the converted `mg/dL` value is stored in `glucose_mg_dl`.
- Conversion uses the exact decimal factor `18 mg/dL per mmol/L`. The canonical database column has three fractional digits; conversion is quantized to three places using decimal `ROUND_HALF_UP` before persistence. No binary floating-point arithmetic is used.
- Responses expose the canonical stored value in `mg/dL` with up to three fractional digits. Response serialization does not round the database value to the request's two-digit precision; JSON numbers may omit insignificant trailing zeroes. The client handles display-unit preferences.
- Requests cannot assign tags owned by another user.
- User-owned resources not accessible to the caller return `404`.
- List endpoints use `{ "items": [...], "next_cursor": null | string }`.
- Cursor pagination uses stable ordering.

Standard error envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request",
    "details": {}
  }
}
```

| Status | Meaning |
| --- | --- |
| `400` | Malformed request |
| `401` | Authentication required |
| `403` | Operation not permitted |
| `404` | Resource absent or not owned |
| `409` | Duplicate name, tag limit reached, or conflicting resource state |
| `422` | Invalid field or domain value |

## 4. Tags API

### `GET /api/v1/tags`

Returns the authenticated user's tags. Archived tags are excluded by default.

| Query parameter | Type | Default | Purpose |
| --- | --- | --- | --- |
| `search` | string | none | Case-insensitive name search |
| `include_archived` | boolean | `false` | Include archived tags |
| `limit` | integer | `50` | Page size |
| `cursor` | string | none | Pagination |

**Response: `200 OK`**

```json
{
  "items": [
    {
      "id": "8a7e4c21-80ae-47dd-bd9a-1a45b90a3140",
      "name": "Poor sleep",
      "usage_count": 12,
      "recent_usage_count": 3,
      "archived_at": null,
      "created_at": "2026-10-16T10:00:00Z",
      "updated_at": "2026-10-16T10:00:00Z"
    }
  ],
  "next_cursor": null
}
```

Tag list items include `usage_count`: the number of currently saved glucose entries
associated with that tag across the user's entire history. Each entry counts once.
Removing an association or deleting an entry reduces the count; unsaved selections
do not count. Counts are calculated from associations, without a stored counter.

`recent_usage_count` counts associations with readings whose `measured_at` falls
within the rolling past seven days (168 hours), inclusive of both the cutoff and
the server's current time. Future-dated measurements are excluded. UTC instants
define the window, so daylight-saving changes do not change its duration. This
uses measurement time, not the time an entry or tag was created.

The mobile tag picker and quick-selection chips sort by `recent_usage_count` descending,
then alphabetically by normalized name (ID breaks any remaining tie). The seven
highest-ranked tags appear as quick selections, together with any selected tags.
Tags unused in that window follow recently used tags, with alphabetical ordering
when recent counts tie. Lifetime counts do not break those ties. Search preserves
the same ranking. The API retains
its stable creation-time cursor ordering; mobile sorts the complete active catalog
(at most 30 tags), independently of how many history pages are loaded.

### `POST /api/v1/tags`

Creates a reusable tag.

**Request**

```json
{ "name": "Poor sleep" }
```

**Response: `201 Created`**

```json
{
  "id": "8a7e4c21-80ae-47dd-bd9a-1a45b90a3140",
  "name": "Poor sleep",
  "archived_at": null,
  "created_at": "2026-10-16T10:00:00Z",
  "updated_at": "2026-10-16T10:00:00Z"
}
```

An existing normalized name (including an archived tag) returns `409 TAG_ALREADY_EXISTS`. The error details include the existing tag ID and whether it is archived.

If the user already has 30 active tags, creation returns `409 TAG_LIMIT_REACHED` with `details.max_active_tags` set to `30`. The limit check and insertion are atomic.

### `PATCH /api/v1/tags/{tag_id}`

Renames a tag globally.

**Request**

```json
{ "name": "Sleep deprivation" }
```

**Response: `200 OK`** — Updated tag resource. Existing associations retain the same `tag_id`.

### `DELETE /api/v1/tags/{tag_id}`

Archives the tag by setting `archived_at`.

**Response: `204 No Content`**. Existing entry associations remain intact.

### `POST /api/v1/tags/{tag_id}/restore`

Restores an archived tag by clearing `archived_at`. Restoration counts toward the 30-active-tag limit. If the user already has 30 active tags, return `409 TAG_LIMIT_REACHED` and leave the tag archived.

**Response: `200 OK`** — Restored tag resource.

Permanent tag deletion is not exposed in the initial API.

## 5. Glucose entries API

New manual readings and changes to `measured_at` must fall on or after the UTC
calendar date five years ago. The cutoff day is inclusive. On February 29 it
falls on February 28 if the earlier year has no leap day. Existing readings can
still be edited with their original timestamp.

### `POST /api/v1/glucose-entries`

Creates a manual measurement and its tag associations atomically.

**Request**

```json
{
  "value": 112.00,
  "unit": "mg/dL",
  "measured_at": "2026-10-16T08:30:00Z",
  "context": "after_meal",
  "note": "Poor sleep last night",
  "source": "manual",
  "tag_ids": ["8a7e4c21-80ae-47dd-bd9a-1a45b90a3140"]
}
```

- `value`, `unit`, `measured_at`, and `context` are required. `value` accepts at most two fractional digits and is preserved with the submitted `unit` in the original-value columns.
- The response `value` is the canonical `mg/dL` database value and can have up to three fractional digits. It may therefore have a different scale from the submitted value.
- `note` is optional and may be `null`.
- `source` is optional and defaults to `manual`; `device` is rejected on this endpoint.
- `tag_ids` is optional and defaults to `[]`.
- Each supplied tag must exist, be active, and belong to the caller.
- Duplicate tag IDs are rejected with `422`.
- Entry insertion and association insertion are performed in one transaction.

**Response: `201 Created`**

```json
{
  "id": "c124bca0-59fd-4685-8a78-99fd8dd3f100",
  "value": 112.000,
  "unit": "mg/dL",
  "measured_at": "2026-10-16T08:30:00Z",
  "context": "after_meal",
  "note": "Poor sleep last night",
  "source": "manual",
  "tag_ids": ["8a7e4c21-80ae-47dd-bd9a-1a45b90a3140"],
  "created_at": "2026-10-16T10:05:00Z",
  "updated_at": "2026-10-16T10:05:00Z"
}
```

### `GET /api/v1/glucose-entries`

Returns a paginated list of the caller's measurements, ordered by `measured_at DESC, id DESC`.

| Query parameter | Type | Purpose |
| --- | --- | --- |
| `from` | datetime | Inclusive lower bound for `measured_at` |
| `to` | datetime | Exclusive upper bound for `measured_at` |
| `context` | enum | Exact context match |
| `tag_ids` | comma-separated UUIDs | Filter by tag IDs |
| `tag_match` | `any` or `all` | Match at least one or every specified tag; default `any` |
| `source` | enum | Exact source match |
| `limit` | integer | Page size; default `50` |
| `cursor` | string | Pagination |

Archived tags remain eligible for historical filtering.

### Example

```http
GET /api/v1/glucose-entries?context=after_meal&tag_ids=8a7e4c21-80ae-47dd-bd9a-1a45b90a3140&tag_match=all
```

**Response: `200 OK`**

```json
{
  "items": [
    {
      "id": "c124bca0-59fd-4685-8a78-99fd8dd3f100",
      "value": 112.125,
      "unit": "mg/dL",
      "measured_at": "2026-10-16T08:30:00Z",
      "context": "after_meal",
      "note": "Poor sleep last night",
      "source": "device",
      "tag_ids": ["8a7e4c21-80ae-47dd-bd9a-1a45b90a3140"],
      "created_at": "2026-10-16T10:05:00Z",
      "updated_at": "2026-10-16T10:05:00Z"
    }
  ],
  "next_cursor": null
}
```

### `GET /api/v1/glucose-entries/{entry_id}`

Returns one owned measurement.

**Response: `200 OK`** — Glucose entry resource as above.

### `PATCH /api/v1/glucose-entries/{entry_id}`

Updates the measurement and/or its tag assignments atomically.

**Request**

```json
{
  "note": "Poor sleep and stressful morning",
  "tag_ids": ["8a7e4c21-80ae-47dd-bd9a-1a45b90a3140"]
}
```

`tag_ids` uses **replacement semantics**:

- Omitted: associations remain unchanged.
- `[]`: remove all associations.
- Nonempty array: replace associations with the specified set.

Existing archived-tag assignments may be retained during unrelated edits or included unchanged in a replacement set. Archived tags cannot be newly assigned to an entry; they must first be restored. The manual API rejects updates and deletion of measurements with `source=device`.

**Response: `200 OK`** — Updated entry resource.

### `DELETE /api/v1/glucose-entries/{entry_id}`

Deletes the measurement and its association rows. Reusable tag records are unaffected.

**Response: `204 No Content`**.

## 6. UI contract: Add measurement

1. On opening the form, fetch active tags using `GET /api/v1/tags`.
2. Display selectable chips for suggested/recent tags.
3. Selecting a chip adds its ID to local `tag_ids`; deselecting removes it. Neither action makes an API request.
4. The **+ Add tags** control opens a searchable tag picker with an option to create a new tag.
5. Creating a tag calls `POST /api/v1/tags`; the returned tag is added to the available options and **automatically selected**. When the 30-active-tag limit is reached, creation is disabled in the picker and the user is directed to archive an existing tag. The server independently enforces the limit.
6. Saving the measurement sends the selected `tag_ids` to `POST /api/v1/glucose-entries`.
7. Discarding the form does not create a measurement. Tags created earlier through `POST /api/v1/tags` remain in the user's reusable tag collection.

Tag management and entry-tag assignment are distinct operations:

| Action | Effect |
| --- | --- |
| Rename tag | Updates the displayed name on all associated entries |
| Change one entry's tags | Changes only that entry's associations |
| Remove tag from entry | Removes association, not tag |
| Archive tag | Hides from default picker; preserves historical associations |
| Restore tag | Makes tag available for new assignments |

## 7. Database security and indexes

RLS is enabled on `glucose_entries`, `tags`, and `glucose_entry_tags`. Policies restrict row visibility and modification to the authenticated `user_id`. The application database role must not bypass RLS. Privileged/service roles are restricted to trusted backend processes.

Example Supabase-style policy (adapt identity resolution for other PostgreSQL stacks):

```sql
ALTER TABLE tags ENABLE ROW LEVEL SECURITY;

CREATE POLICY tags_user_isolation ON tags
FOR ALL
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());
```

Equivalent policies apply to the other user-owned tables. Composite foreign keys additionally enforce cross-table ownership.

```sql
CREATE UNIQUE INDEX tags_user_name_unique
ON tags (user_id, normalized_name);

CREATE INDEX tags_user_active_idx
ON tags (user_id, name)
WHERE archived_at IS NULL;

CREATE INDEX glucose_entries_user_measured_idx
ON glucose_entries (user_id, measured_at DESC, id DESC);

CREATE INDEX glucose_entry_tags_tag_idx
ON glucose_entry_tags (tag_id, glucose_entry_id);
```

All API queries are user-scoped. Tag ownership and active status are validated transactionally when assigning tags.

## 8. Current boundaries

The API implements manual glucose/tag operations and the numeric conversion rules above. It has no device-ingestion endpoint, creation idempotency key, offline write queue or clinical recommendation engine. Device-origin rows can be represented by the model but cannot be created, edited or deleted through the manual endpoint.

Tag colors/icons and frozen historical tag labels are absent. Account export/erasure and a physical health-data retention/purge workflow are not implemented. These limits are independent of the RLS and relational checks that enforce the existing API's account boundaries.
