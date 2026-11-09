# Model and invariants

## Entity relationships

```mermaid
erDiagram
    AUTH_USER ||--|| ACCOUNT_PROFILE : identity
    ACCOUNT_PROFILE ||--o{ MEAL : owns
    MEAL ||--|{ MEAL_REVISION : versions
    MEAL_REVISION ||--o{ MEAL_INGREDIENT : freezes
    FOOD_PROVIDER ||--o{ FOOD_DATASET : publishes
    FOOD_DATASET ||--o{ FOOD_SOURCE_RECORD : identifies
    FOOD ||--o{ FOOD_SOURCE_RECORD : revisions
    FOOD_SOURCE_RECORD ||--o{ FOOD_NUTRIENT : contains
    NUTRIENT_COMPONENT ||--o{ FOOD_NUTRIENT : defines
    FOOD_SOURCE_RECORD ||--o{ PORTION_DEFINITION : supplies
    FOOD_SOURCE_RECORD ||--o{ FOOD_BARCODE : resolves
    FOOD_SOURCE_RECORD ||--o| FOOD_GI : optional
    FOOD ||--o| CUSTOM_FOOD : private_extension
    ACCOUNT_PROFILE ||--o{ CUSTOM_FOOD : owns
    FOOD o|--o{ MEAL_INGREDIENT : live_reference
    FOOD_SOURCE_RECORD o|--o{ MEAL_INGREDIENT : frozen_source_reference
    MEAL_INGREDIENT ||--o{ INGREDIENT_NUTRIENT_SNAPSHOT : freezes
    NUTRIENT_COMPONENT ||--o{ INGREDIENT_NUTRIENT_SNAPSHOT : identifies
    MEAL_REVISION ||--o{ MEAL_NUTRIENT_SNAPSHOT : totals
    MEAL_REVISION ||--|| MEAL_DERIVATION : calculates
    ACCOUNT_PROFILE ||--o{ MEAL_IMAGE : owns
    MEAL_REVISION ||--o{ MEAL_REVISION_IMAGE : links
    MEAL_IMAGE ||--o{ MEAL_REVISION_IMAGE : used_by
    MEAL_IMAGE ||--o{ MEAL_ANALYSIS : input
    MEAL_ANALYSIS ||--o{ ANALYSIS_SUGGESTION : produces
    MEAL_REVISION ||--o{ SUGGESTION_REVIEW : records
    ANALYSIS_SUGGESTION ||--o{ SUGGESTION_REVIEW : decision
    MEAL_INGREDIENT o|--o{ SUGGESTION_REVIEW : final_entry
    SYMPTOM ||--o{ MEAL_SYMPTOM : vocabulary
    MEAL_REVISION ||--o{ MEAL_SYMPTOM : observations
    ACCOUNT_PROFILE ||--|| NUTRITION_DISPLAY_PREFERENCE : configures
    NUTRITION_DISPLAY_PREFERENCE ||--o{ NUTRITION_DISPLAY_COMPONENT : orders
    ACCOUNT_PROFILE ||--o{ MEAL_AUDIT_EVENT : actor
    MEAL ||--o{ MEAL_AUDIT_EVENT : records
    ACCOUNT_PROFILE ||--o{ MEAL_IDEMPOTENCY_KEY : deduplicates
```

| Entity/table | Rationale and mutability |
|---|---|
| Existing User / AccountProfile | Identity authority / tenant UUID. Do not create a second user system. |
| FoodProvider | Seed row: stable arbitrary slug, adapter key, capabilities, enabled flag and policy. Provider names are data, never DB enums. |
| FoodDataset | Immutable licence/attribution + dataset/type/version + release/retrieval metadata. Version may be null if unknown; retrieval time never is. Freeze licence text/reference/hash when creating dataset. |
| Food | Canonical local identity and searchable display name; current source pointer; nullable owner for public vs private foods. One identity per provider food, no automatic cross-source food merging. |
| FoodSourceRecord | Immutable retrieved revision: provider ID as text, dataset FK, raw payload/hash, component catalogue hash, adapter/mapping version, basis 100 g or 100 ml. Food pointer is retained until privileged purge; history never depends on it. |
| NutrientComponent | Stable dictionary code, definition, tag system/tag, canonical unit; semantic changes get a new code, not reinterpretation of old snapshots. |
| FoodNutrient | Revision-specific normalized decimal, explicit known/estimated/missing/not-applicable/below-quantification state and original value/unit/path/derivation metadata. One row per core tracked component, including missing rows; absent optional components mean missing. |
| PortionDefinition | Revision-specific household/size/package definition, quantity, unit, gram and/or ml equivalence, provenance and estimate status. Density is a separate optional, sourced record property; no inferred water density. |
| FoodBarcode | GTIN-14 string plus original scanned/source code, country/market and source revision. Nonunique across providers/markets; package size isn't a user portion. |
| CustomFood | Private extension to Food, creator/update actor and soft deletion. New custom edits append FoodSourceRecord using seeded `user-entered` provider; prior revisions unchanged. |
| FoodGI | Optional independently sourced glucose-reference GI, preparation/qualifiers and source citation/licence. Initial providers do not imply GI coverage. Stored independently from nutrient rows. |
| Meal | Stable owned aggregate, current revision number, mutable deletion time; lock for edits/deletes. |
| MealRevision | Append-only full meal metadata, notes, symptom-answer state, actor/reason/action/time. A revision repeats all entries/symptoms/image links; no partial history reconstruction. |
| MealIngredient | Revision-local immutable entry with stable logical `entry_id` across revisions. Nullable live food/source pointers; frozen name, provider identity/licence/basis, portion conversion, cooking method, entry origin/GTIN and suggestion ID. |
| IngredientNutrientSnapshot | Frozen canonical and original unit/definition/basis/source values, portion result, status and source provenance per component. Never dereference a live food to render a logged nutrient. |
| MealNutrientSnapshot | Complete total or null plus known subtotal, known/total entry counts, missing entry IDs and completeness. Component identity/unit frozen here too. |
| MealDerivation | Algorithm name/version, inputs (entry IDs and immutable snapshot IDs), decimal policy, outputs including macro weight denominator and GI status/reason/evidence. |
| MealImage / MealRevisionImage | Owned upload/validation/retention metadata separate from historical attachment. No S3 URL or key exposed to ordinary meal reads. One image can be linked to multiple revisions of the same owner's meals. |
| MealAnalysis / AnalysisSuggestion | Durable asynchronous job, worker lease/attempts, input image checksum/version, processor/model/requested and resolved versions, prompt/schema versions, confidence and unedited structured suggestions. No PII in external request IDs. Retain exact prompt templates/schema artefacts in an immutable release registry keyed by stored version/hash; avoid sending notes/symptoms/account metadata to recognition. |
| SuggestionReview | Revision-specific accepted/edited/rejected decision, original suggestion pointer, final entry pointer (null on reject), actor/time. Rejects are retained even though no ingredient is created. Name-level review is stored on the revision. |
| Symptom / MealSymptom | Simple selected codes per meal revision, with localized label/vocabulary snapshots preserving retired terms. No severity or onset/observation time; one row per selected code per revision. |
| NutritionDisplayPreference / Component | Owned toggles plus ordered component rows; future nutrients need dictionary/seed data, no new preference columns. |
| MealAuditEvent | Append-only actor (user UUID or opaque service ID), action, before/after revision numbers and changed field paths. Actual before/after values are in immutable revisions; avoid a second plaintext health-data copy. |
| MealIdempotencyKey | Unique tenant/key hash, normalized request hash, original response body/status, resource/revision, expiry; atomically committed with creation. Encrypted at rest, not a general request log. |

## Snapshot boundary, writes and concurrency

**ASSUMPTION:** only saved meals persist as Meal; unsaved drafts are client state. `POST /meal-previews` performs the same validation/calculation contract without creating history. A create references exact `food_source_record_id` and portion definition IDs obtained from food detail, never a mutable “latest” selector. Preview returns `input_hash` and algorithm version; create recalculates from those pinned immutable inputs and returns its own definitive summary. No client-submitted computed nutrient totals are trusted.

POST atomically writes meal, revision 1, entries, nutrition snapshots, derivation, images/symptoms/reviews, audit and idempotency response. A ready owned image and successful owned analysis are required for references. A successful analysis contributes a suggested name and N ingredient suggestions. Save requires one decision per suggestion for the referenced analysis, including rejected ones, and a name decision; accepted means final fields equal the suggestion's confirmed canonical fields; edits preserve both. Unmatched suggestions cannot be accepted into a logged ingredient until mapped to a source revision/custom food. Manual additions remain separately marked manual/custom. Never let clients supply authoritative model/prompt/confidence metadata.

PATCH requires `If-Match: "<revision>"`; omitted fields copy the old revision verbatim. Arrays, when supplied, fully replace that array. For ingredients, existing `entry_id` with `reuse_snapshot: true` copies its frozen values, including when the food is deleted. Explicit changes reference a pinned source revision and rebuild that entry snapshot. Reusing an entry while changing food/portion is invalid. Unchanged entries must not refresh merely because the user edited notes. Preserve inherited suggestion reviews and permit additional owned analysis reviews; re-editing an accepted suggestion makes that revision's decision edited. Rejected decisions require an explicit list entry; empty list cannot silently erase retained provenance. Same-owner foreign keys and deferred aggregate validation must agree before commit.

Edits append revision N+1 and update the head under a row lock; conflict is 412, missing precondition 428. DELETE appends a `deleted` revision (copying previous contents) plus event, sets deleted_at, and returns 204. Repeated delete is 204 for the owner; GET/list then hide it. Deleted resources are 404 to all other users. No public restore in v1. Audits/history follow the same tenant scope. API resources never accept user_id.

Source records and saved revisions are assembled with sealed_at=null, then sealed once before commit. Deferred SQL guards reject unsealed commits and child inserts after sealing; sealing cannot change any other fields. The immutable boundary includes dataset/source revisions, values/servings, saved revisions and children, suggestion outputs/reviews and audit events. Jobs can change operational state until terminal; terminal payloads cannot be overwritten. Reference cache refresh inserts new records and advances only the Food pointer. Ordinary food removal is soft deletion. FK `SET_NULL` on live meal references is reserved for privileged erasure; embedded provenance remains sufficient independently.

## Normalization and missingness

**ASSUMPTION:** quantities are nonnegative NUMERIC(20,8), portion quantities positive; wire decimals are strings (up to 12 integral + 8 fractional digits). Storage/calculation quantization uses the versioned 8-place policy below; UI label rounding occurs only at presentation. Units are g/mg/ug, kJ/kcal, ml where applicable; the dictionary specifies one canonical unit per component. Basis is exactly 100 g edible food or 100 ml. Store raw submitted portion quantity/unit, resolved g and/or ml, conversion factors, density if used, provenance/version, food preparation and estimate flags. Raw and cooked foods are distinct source records; selecting “fried” does not invent a retention/yield correction.

Initial dictionary: ENERC (kJ), PROT (g), FAT (g), CHOAVL (g available carbohydrate), CHOCDF (g carbohydrate by difference), FIBTG (g dietary fibre), SUGAR (g total sugars), NA (mg). Tag meanings are documented in seeds; do not call CHOCDF equivalent to CHOAVL. Additional components are rows. Percentages and GI are derived outputs, not fake nutrient components.

For mass input `kg -> g` is exact; volume `dl -> ml` is exact. Volume -> mass requires a food-specific density or provider household mass. A per-100ml food can calculate a volume portion directly even when grams are unknown; return grams null and a reason. If a grams-only source is selected and volume cannot be resolved, return 422 `PORTION_CONVERSION_UNAVAILABLE`. A per-100ml source with mass-only input similarly requires density. Use Fineli's food-specific household/S/M/L values as frontend defaults, pinned to the selected source revision; users can change the amount for their meal entry. No invented app S/M/L defaults in this release. Do not silently choose a standard “cup” across locales or transfer a Fineli food's weight to an unrelated product.

The `defined` portion input can include an optional `measured_override`: the user's final total amount in g/kg/ml/dl/l for the ingredient entry. Without it, quantity multiplies the provider definition as before. With it, the explicit total replaces that calculated amount; it is not multiplied again. Snapshot the original definition, multiplier, final input and resolved mass/volume; set the conversion source to user when overridden and retain the original Fineli provenance/estimate flag in definition_snapshot. For example, a Fineli medium serving of 180 g with a user override of 200 g keeps the 180 g default in the snapshot and computes nutrients for 200 g. Never update the shared definition or old meals. A normal measured input without a definition remains available when no default exists. The backend performs canonical conversion and calculations from the confirmed input, regardless of frontend defaults.

For each component: `portion_value = per_100_value * resolved_basis_quantity / 100`. Known zero is stored as value `0`; unknown is null with a missing reason. Below-quantification remains null (with limit metadata), never zero. `not_applicable` is not zero. Each displayed nutrient carries frozen provider food ID, dataset/type/version/retrieved_at, licence/attribution, original path/unit/basis, mapping and calculation versions. Estimates retain estimate labels even after acceptance.

Totals sum only semantically identical codes/units. If any entry lacks a known/estimated value, `value = null`, `known_subtotal` contains only supported entries, completeness is partial (or unavailable if none); expose missing entry IDs. No “total calories” badge based on an incomplete subtotal. Completeness uses counts for an explicit required component set/version, not an unexplained all-nutrients percentage. Estimated-but-present totals can be complete and estimated simultaneously. Preferences hide values, not warnings.

`nutrition-v1` uses decimal arithmetic with 8-place ROUND_HALF_UP intermediate quantization; retain factors/input snapshot IDs. Energy is source ENERC; display kcal = kJ / 4.184. Missing source energy stays missing; no fallback energy formula disguised as a measured/source total. An optional later derived energy must have a separate definition/version and input trace.

Macro display contains grams and **weight percentages**, confirmed on 2026-11-09. Algorithm `macro-weight-v1`: `denominator_grams = CHOAVL_g + PROT_g + FAT_g`; `percent_i = macro_grams_i / denominator_grams * 100`. This denominator is the three macro weights, not total meal mass (which includes water and other components). For 30 g carbohydrate, 20 g protein and 10 g fat, the shares are 50%, 33.33% and 16.67%. No kcal factors enter this calculation; source energy remains separate. If any ingredient lacks any required macro, or the denominator is zero, all percentages and denominator_grams are null with a reason; keep known grams/subtotals. CHOCDF is separately visible but not substituted into CHOAVL. Freeze percentage_basis=weight, the denominator definition, input snapshot IDs, unrounded percentages and algorithm version. Round labels independently without rewriting stored values to force a 100% sum.

## GI policy

GI is not additive. **ASSUMPTION:** `gi-weighted-v1` is a candidate, disabled for initial release. With a licensed glucose=100 GI matched to every carbohydrate-contributing ingredient/preparation and complete available-carbohydrate values: `estimated_GI = sum(GI_i * available_carbs_i) / sum(available_carbs_i)`. Zero-carb ingredients need no GI only if carbs are explicitly known zero. No carbohydrate or any missing carb/GI -> unavailable with reason, never GI=0 or default moderate. Candidate category thresholds: low <=55, moderate >55 and <70, high >=70, applied before rounding; keep algorithm/config version and per-entry GI evidence. GI sources may have values over 100; no arbitrary upper bound 100.

Mixed-meal fat/protein, processing, ripeness, portion errors and individual responses limit that estimate; it does not predict an individual's glucose response. Primary research reports that fat/protein can change mixed-meal responses, supporting the need for validation rather than assuming this formula is clinically adequate. [Mixed-meal prediction study](https://pubmed.ncbi.nlm.nih.gov/30218140/). No GI generation by the LLM or proxy from food category. The schema supports future GI evidence but initial API results return `unavailable`, `policy_disabled` or `no_gi_source`; the UI must support that state. A suitable licensed GI source and clinical evaluation remain release gates.

## Photos and async analysis

**ASSUMPTION:** one photo per analysis initially; multiple independent images can attach to a meal. Upload flow:

1. POST upload URL with JPEG/PNG, exact byte length <=10 MiB, base64 SHA-256 (32 bytes), optional client dimensions. Backend creates an owned pending image and returns a 5-minute signed PUT URL with required checksum and content-type headers. URL grants only one random quarantine key; body size is checked on confirmation (PUT URLs do not provide a POST-policy content-length-range). Upload control-plane rate/user quotas prevent unbounded pending objects.
2. Client uploads directly, without API bearer credentials, then POSTs confirm. Repeated confirm is idempotent. Backend HEADs the exact key, verifies signed checksum, size, type and owner; does not trust client EXIF, ETag as SHA-256, or claimed dimensions.
3. Return validating; worker decodes with pixel/decompression limits (<=40 megapixels, <=12000 on either axis), validates actual file type, strips EXIF/GPS, re-encodes to a private immutable ready key, computes new checksum/dimensions. Store both uploaded and sanitized MIME types/checksums, S3 version IDs and bytes; content_type is the uploaded MIME and ready_content_type is image/jpeg after sanitization. Enforce the size cap again after re-encoding. Read only the verified upload version during sanitization to prevent a still-valid PUT from overwriting its contents. Invalid/missing/expired upload -> rejected/expired, purge quarantine.
4. Client polls GET image until ready. POST analysis references its image ID; job snapshots sanitized key/version/hash internally. No client URL fetch (prevents arbitrary external fetch). Job status is queued/running/succeeded/failed/cancelled; `GET /meal-analyses/{id}` includes immutable suggestions when succeeded. Cancel endpoint is best effort, but a cancelled job cannot later publish a result.
5. Worker claims with row lock/lease, bounded attempts (3) and deadline (2 minutes per attempt); lease expiry allows retry, terminal timeout/provider/unreadable_image/invalid_result errors are sanitized and retryable metadata explicit. Reanalysis creates a new job. Internal outbox/DB polling must enqueue only after commit; no network LLM call within the API DB transaction.
6. User reviews, resolves suggestions to source foods and saves. A result from a mismatched image checksum/model schema is invalid. Confidence is model-reported uncalibrated metadata (null if absent), never a safety score. Store requested model alias, resolved immutable model/version if disclosed, provider request ID and prompt/template/schema version hashes. If processor cannot disclose a fixed model, store `resolved_model_version=null` and block use where traceability policy requires it.

Key scheme: `meal-images/v1/quarantine/<random-image-uuid>/<random-object-uuid>` and `meal-images/v1/ready/<random-image-uuid>/<random-object-uuid>.jpg`. No name, email, tenant ID, date of birth, meal title or original filename. Bucket is private, public access blocked, SSE-KMS, TLS, narrow writer/reader roles. Presigned URL is a bearer secret; never log/cache it. Sanitized objects are never overwritten. User reads request a separate 60-second signed GET after ownership check; no permanent public image URL. AWS documents that signed URLs remain usable until expiry; immutable ready keys avoid reuse changing analysis inputs. [S3 presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html).

**ASSUMPTION:** expire unconfirmed uploads at 1 hour; quarantine lifecycle removes all versions within 24 hours, abort multipart uploads after 1 day (multipart not exposed in v1). Unattached ready photos/abandoned analyses expire after 7 days; attached photos persist until user removal/account erasure or the approved retention policy. Purge all S3 object versions/delete markers and external processor copies; do not rely on a delete marker. Image tombstone retains no live key after purge, only minimum authorized provenance. Analysis suggestions for saved meals follow meal retention; abandoned job payloads follow 7 days. Image removal does not recompute nutrition. Soft meal deletion immediately revokes ordinary image access, while approved purge schedule controls physical removal; shared images remain accessible only via another active owned meal. Original photo is not required indefinitely to reproduce a nutrient calculation.

## Privacy, audit and migrations

Health notes, symptoms, images, food matches and inferred nutrition are user scoped. Reuse existing transaction-local RLS; workers set one user's UUID inside each transaction and use a restricted service role (no blanket BYPASSRLS). Composite tenant FKs protect child links; public catalogues cannot link to private custom foods. User-input foods never enter shared search/cache. Raw LLM responses and photos are untrusted data, not instructions; no tools/actions from image text; validate structured output and food identifiers.

Export includes all owned meals and revisions, provenance, reviews, symptoms, custom food versions, preferences and image files or short-lived authorized downloads. Soft delete is not GDPR erasure. Erasure must purge dependent revisions, audit health content, idempotency bodies, caches/drafts, image versions and processor copies; back-up expiry and restore-time re-erasure need documented procedures. Immutability protects normal edits, not indefinite retention against erasure. A dedicated audited erasure DB role can bypass append-only guards; the application role cannot. Legal holds require a specific lawful basis, restricted access and expiry; do not silently retain everything “for medical device audit.” **OPEN QUESTION:** define export/erasure account-level endpoints with the identity team; existing account API has neither, and this contract does not claim to implement them.

Identify the Article 6 basis and Article 9 exception, transparency, data minimization, processor agreements and any international transfers before release. Evaluate DPIA need and Article 35 high-risk processing, retention under Article 5, access/erasure/portability rights and restrictions with counsel. [EU Commission GDPR principles](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en), [data-protection rights](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/dealing-requests-individuals_en). No regulatory compliance claim follows from this schema.

All new tables are additive. Existing glucose/accounts rows need no fabricated backfill. Enable pg_trgm via migration/admin grant, plan catalog import separately from schema transaction, and index GTIN/name/user-time. ORM uses UUID v4 application defaults as existing models; composite references are in the SQL overlay. Migrations must set policies before granting runtime access, and immutable-table SQL privileges distinguish API writer, catalog importer, worker and erasure role. Do not grant UPDATE/DELETE on immutable snapshots to the runtime role; the only construction exception is column-level UPDATE(sealed_at) on source records and meal revisions. Parent-lock guards require that narrow update permission. Revoke public function privileges where applicable; data purge is privileged, audited and scoped. On promotion generate actual Django state migrations and reviewed reverse DDL; rollback after real data exists is a retention/data-loss decision, not an automatic migration rollback.

## Open risks

| Risk | Effect / release evidence needed |
|---|---|
| Regulatory intended purpose | Medical-device classification, quality system, clinical evaluation and risk controls are not established by a contract. Approve intended use and validation before clinical claims. |
| GI licensing and validity | Neither initial source establishes licensed GI coverage; initial GI unavailable. Validate source/preparation matching and mixed-meal algorithm before enabling. |
| Fineli compatibility | Positional component ordering and conflicting convenience fields require pinned catalogue + schema/fixture tests and quarantining drift. Retrieval timestamps are not official dataset versions. |
| Licences | Freeze attribution and transformations; OFF ODbL database obligations and commercial snapshot/redistribution rights need review before enabling those sources. A cache boundary alone is not a legal solution. |
| Nordic barcodes | Coverage unknown; benchmark a representative country/retailer sample, including private label and serving/package distinctions. Do not infer country from GTIN prefix or claim FDC has adequate Nordic coverage. |
| Nutrient semantics | Available vs by-difference carbs, food preparation, density, edible portion, units and below-limit values can materially change results. Reviewed adapter fixtures and source-specific quality flags required. |
| Recognition quality | Hidden oils, mixed dishes, occlusion, no scale reference and cooked mass cause portion errors. User confirmation doesn't validate accuracy; retain estimate labels, original suggestions and matched foods. |
| Privacy/processors | Photos can include people/location; EXIF stripping, EU-region configuration and processor no-training/deletion commitments need verification. Encrypted health payloads must not appear in logs/errors/analytics. |
| Operational concurrency | Presigned overwrites, duplicate jobs, abandoned images, stale edit ETags, ambiguous save retries and partial source outages need integration checks. |
| Migration/storage | Snapshot volume, payload retention, GIN import cost, enum evolution, DB grants/worker RLS, purge ordering and immutable triggers need staging rehearsal. No applied migration or load evidence provided. |
| Product and release decisions | Online-only initial save, simple symptoms, macro weight percentages, editable Fineli defaults and initial GI unavailable are confirmed. Market/language targets, symptom vocabulary, retention periods and processor approvals remain release gates listed in README.md. |
