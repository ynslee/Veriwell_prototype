# Meal logging: proposed data model and API contract

Design date: 2026-11-06; product decisions updated 2026-11-09. Status: deterministic backend/client data layers implemented; image analysis remains a future design. No regulatory approval is implied.

## Confirmed decisions and remaining assumptions

The user's answers on 2026-11-09 establish the following implementation scope, using the numbering from the clarification message:

1. Descriptive meal logging; no treatment/dose recommendations. GI remains unavailable until its source and estimation policy are licensed and validated.
2. Use free/freemium nutrition providers for now. Keep the provider abstraction; paid-only providers are deferred. **ASSUMPTION:** Finland first and fi/sv/en names remain the proposed market/language defaults; the reply specified budget, not geography. Fineli and FDC remain the initial composition sources, and barcode coverage still needs verification.
3. Macro percentages are **weight percentages**: each macro's grams divided by total carbohydrate + protein + fat grams, not by total meal weight. Retain the proposed default allowing incomplete meals to be saved with visible warnings; available and by-difference carbohydrate stay separate.
4. Online search/analysis/save initially; unsaved drafts remain in memory and do not survive an app restart. Retry uncertain saves with the same idempotency key.
5. Users can edit/delete saved meals. Edits preserve immutable prior revisions; ordinary deletion hides meals, while account erasure is separate.
6. Symptoms are simple meal-level selections. No severity, onset or separate observation-time input; keep explicit unanswered/none/reported states and stable vocabulary codes.
7. Use food-specific Fineli serving values as frontend defaults, editable for each ingredient. Preserve the selected original default and the final user amount in the frozen snapshot; edits do not modify Fineli or shared catalogue values. **ASSUMPTION:** overrides apply to this meal entry, not a persistent personal serving-default library. When Fineli provides no suitable default, require an explicit amount rather than inventing a size or borrowing another food's weight. Cooking method remains descriptive and does not automatically alter nutrition.
8. EU hosting/private storage is accepted as the direction. Retention periods and processor terms remain provisional; accepting the design does not establish a lawful basis or approve a processor contract.

**OPEN QUESTION:** confirm initial countries/languages and barcode coverage targets before launch. **OPEN QUESTION:** assign the privacy/regulatory owner and approve the Article 6 basis, Article 9 condition, retention schedule, symptom vocabulary and LLM processor terms before real health-data processing. These are release gates; development can continue with synthetic data.

## Implementation status

See [deterministic implementation and setup](implementation.md) for the operational endpoints, actual migrations, client layers, tests and provider limitations. The broader design below still documents future photo/analysis work. Meal screen components are outside this phase.

## Repository findings and scope

Backend: Django 5.2, Django REST Framework, psycopg, PostgreSQL 17 (Compose), Django ORM/migrations. See `server/requirements.txt`, `server/config/settings.py`, `server/glucose/models.py`, and `server/glucose/migrations/0001_initial.py`. Feature resources use UUID v4; `accounts.AccountProfile.public_id` is the public tenant UUID, distinct from Django User's integer PK. Follow snake_case tables/API fields, UTC aware timestamps, decimals, `/api/v1` without trailing slashes as in glucose, bearer JWT, signed cursors, and tenant transaction setting `veriwell.user_id`. Identity endpoints' camelCase is an existing exception.

Mobile uses `mobile/features/<feature>/{components,hooks,services,api}`, with feature `types.ts`. DTOs preserve wire snake_case; services expose camelCase domain types. Existing error envelopes only wrap glucose/tag paths: implementation must extend that path handling to this feature. The `meals` app now implements deterministic logging. There is no S3 client, LLM worker, queue or image-analysis infrastructure in this phase. **ASSUMPTION:** a durable PostgreSQL job table plus a separately deployed worker is sufficient initially; queue infrastructure is a later operational choice.

Files:

- [Model, ER diagram, calculations, privacy and risks](model.md).
- [Django ORM schema](django/models.py), [native enum prelude](django/enums.sql), plus mandatory [database invariants](django/constraints.sql). This is an unregistered proposed `meals` app, not an applied migration. The SQL overlays the ORM schema; neither is sufficient alone.
- [Initial provider and nutrient dictionary seeds](django/initial-data.json). Public adapters are disabled pending validation/configuration; `user-entered` is private app data.
- [Verified sources, mappings and provider policy](providers.md); [Python provider protocol](provider.py).
- [OpenAPI 3.1 contract](openapi.yaml), authoritative for wire shapes and endpoint semantics.
- [Screen/service map](screens.md); [validation results and limits](validation.md).
- `mobile/features/meals/api/mealDtos.ts`: all wire DTOs and operation request/response types.
- `mobile/features/meals/types.ts`: client domain types; `services/mealService.types.ts`: service interface only.

The original design artifacts remain references; runtime transport, deterministic calculations and migrations now live in the implementation paths linked above. No meal UI, image upload, LLM worker or production deployment is introduced.

## UI gap analysis

The attached `docs/meal-flow.png` is a rough flow, not an instruction source.

| Screen | Evidence in image | Requirement/gap and proposed contract support |
|---|---|---|
| 01 log meal | Meal name and date/time, manual and photo branches | Meal type not visible: require breakfast/lunch/dinner/snack/other. Preserve timezone and UTC instant. Barcode entry point missing. “Now/next meal” controls need product clarification. |
| 02 search | Food results, custom ingredient, selected list | Source labels/attribution, barcode branch, duplicate provider candidates and unavailable nutrients missing. Custom nutrition editor/servings absent. Search has source filter and explicit provider failures. |
| 03/03b portion | Grams/serving choices and cooking method | Use Fineli food-specific defaults and allow amount edits; preserve default vs final amount/source. Volume-density gaps and raw/cooked matching still need explicit handling. Cooking metadata does not itself adjust nutrient content. |
| 04 photo | Camera/gallery and analyze action | Upload, checksum validation, processing/timeout/cancel/error/retake and privacy/retention not shown. Photo need not have a saved meal yet. |
| 05 review | Suggested ingredients, edit/add/remove | Name/portion confirmation, unmatched suggestions, original-vs-final audit, reject-all, multiple-photo/reanalysis handling missing. Explicit review decisions required; LLM estimates alone cannot supply nutrients. |
| 06 summary | Energy, macros, GI, ingredient list, note/symptoms | Need backend preview before Save, separate partial subtotal from complete total, calculation version and sources, GI unavailable explanation. Macro denominator is the sum of the three macro weights. |
| 06b symptoms | Positive/negative feeling chips | Simple selections approved; no severity/onset fields. Preserve no-response vs explicitly-none; vocabulary approval and later corrections still need handling. |
| 07 saved | Confirmation and links | No saved-meal edit/history, concurrency, delete/export/erasure or stale-source handling shown. Revision endpoints cover history. |
| 08 display | Display switches and GI notice | Persist per-user ordered nutrient choices plus macro/GI/breakdown toggles. Preferences never alter snapshots or replace missing data. |
| Cross-flow | No offline/error flow | Permission denied, upload failure, provider outage, empty result, incompatible units, save retry, accessible warnings and cross-device conflicts need product work. |

## Validation and handoff

The ORM files in this docs folder are the full future design, intentionally outside installed Django apps. The deterministic subset has been promoted into server/meals with deployable migrations; do not apply the broader design on top. For the remaining future schema work: create the `meals` app; move ORM declarations; generate Django migrations with dependency `accounts.0002_accountprofile_public_id`; add `TrigramExtension` and `RunSQL` for `enums.sql` before table creation, then `RunSQL` for `constraints.sql` after table creation (extension must precede the GinIndex); include reverse overlay operations before dropping tables, then DROP TYPE after tables. Closed meal entry enums reuse the existing `glucose.fields.PostgreSQLEnumField`; other closed choices have DB CHECKs. Providers/datasets are never enums. Keep migration state aligned with the ORM, review generated DDL, then add runtime grants matching existing least-privilege policies. Do not apply this SQL to the existing application database on its own.

Acceptance gates for implementation: cross-tenant FK/RLS isolation; immutable old revisions under food refresh/delete; all nutrient derivations reproducible; positional Fineli catalogue changes rejected; FDC full vs abridged/label basis fixtures; GTIN leading zero/check digit/candidate conflicts; unknown/zero/partial totals; density absence; concurrent revision edits; idempotency replay/mismatch/expiry; duplicate worker claim/timeout; same-owner ready image verification and upload-overwrite race; export/erasure across revisions, jobs and S3 versions. The subset already exercised at schema/contract level is recorded in validation.md; the remaining gates require future implementation tests, and no end-to-end feature implementation is claimed.
