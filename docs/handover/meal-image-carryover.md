# Meal image carryover and editing handover

Implementation date: **2026-12-02**. Independent QA follow-up: **2026-12-02**.
Latest combined-code checks: [pre-push integration verification](#pre-push-integration-verification-2026-12-02).
Implementation follow-up and independent QA recheck: **2026-12-02**.
**The processing-state API fix is independently verified: 290 backend tests and
879 mobile tests pass.** See the [latest QA recheck](#independent-qa-recheck-after-the-processing-guard-2026-12-02)
for the added guard coverage, current check results, and remaining gaps.
**The full original ticket has not passed QA:** live analysis, entitlement
enforcement, and attempt/timeout recovery remain unimplemented under the user's
narrowed scope. The original QA findings and run results below are retained as
historical evidence. The pre-existing `.gitignore` and `image-upload.md` edits
were preserved.

## Current status and agreed scope

Saved meals can be used as the basis for a new occasion while retaining their
photos. Saving duplicates retained photos inside object storage into new keys
and image records. It also clones frozen ingredient/nutrition snapshots and any
stored image-analysis results. Copying neither invokes an analyzer nor enqueues
an analysis job.

The shared meal editor shows inherited images and provides change, remove, and
add controls. Leaving an image unchanged keeps it. Image changes stay in the
draft until the meal is saved; cancelling leaves the saved meal untouched.
Ingredients remain independently editable, including after removing all photos.
Meals still require at least one ingredient, as before.

The user explicitly narrowed the original ticket: **no live analysis now**.
The existing analyzer interface and mock-only demo flow are preserved. Added
infrastructure stores results separately, associates them with an exact image
and checksum, copies them independently, and identifies outdated results. There
is no new analyzer, worker, analysis action, entitlement policy, execution
lifecycle, or full-screen analysis UI. The QA follow-up adds a backend 409 guard
against erasing an image already marked `processing`. Original ticket criteria
involving actual analysis remain future work under this revised scope.

## Start here in the next dev session

Read root/server/mobile `AGENTS.md`, the existing [upload handover](image-upload.md),
the latest QA recheck below, and the code map. The implementation session did not
modify test files. The first independent QA pass added 73 cases; the recheck added
10 more backend cases. The cumulative QA additions are **83 cases** (63 backend,
20 mobile), with obsolete assertions updated without weakening their guarantees.

Existing assertions updated by QA:

- `server/tests/test_meals.py::test_provider_mapping_is_keyed_and_retains_carb_semantics_and_gtin`
  now requires 15 contract paths and the copy operation, replacing the obsolete
  count of 14.
- The image-reuse cases in `mobile/features/meals/services/meals.test.ts` and
  `mobile/features/meals/hooks/useMealFlow.test.tsx` now require retained source
  IDs for previews/server copying, replacing the former clear-image expectation.
  They also check that the source array is not shared with the draft.
- `server/tests/test_meal_images.py::test_edit_racing_meal_deletion_cannot_attach_an_image_to_a_deleted_meal`
  now requires the exact deferred erasure job when editing wins the race.
  Immediate access revocation, eventual erasure, and candidate-image preservation
  are checked. When deletion wins, the original no-pending-job assertion remains.

The new tests additionally verify independent object/row duplication, source
isolation, frozen snapshot retention, and absence of analysis work on copy.

## Code map

| Area | Main files | Responsibility |
| --- | --- | --- |
| Copy orchestration | `server/meals/copying.py` | Snapshot cloning, object-copy reservations, source revision checks, idempotency, orphan cleanup. |
| Copy API | `server/meals/views.py`, `urls.py`, `contract.json` | Owner-only copy endpoint with source `If-Match` and `Idempotency-Key`. |
| Storage | `server/images/storage.py` | Private S3-compatible `copy_object`, retaining content type and private cache metadata. |
| Attachment edits | `server/meals/services.py`, `server/images/services/meals.py` | Append revisions, reject erasure of processing images, revoke removed-image access, and enqueue deferred erasure. |
| Result infrastructure | `server/images/models.py`, `services/results.py` | Separate frozen output records, image/checksum guard, current/outdated read projection. |
| Cleanup | `server/images/management/commands/purge_image_deletions.py` | Existing image erasure plus expired/abandoned copy reservations. |
| Schema | `server/images/migrations/0004_imageanalysisresult_imagecopyreservation_and_more.py` | Result/reservation tables, RLS, and owner/meal/image composite foreign keys. |
| Runtime grants | `server/postgres/grant-local-app-privileges.sql` | Result reads/inserts and reservation lifecycle permissions. |
| Mobile transport | Meal API, DTOs, runtime schemas, mapping, service interfaces, real/mock services, `hooks/useMeals.ts` | Copy request and optional stored-result projection. |
| Mobile state | `services/meals.ts`, `hooks/useMealFlow.ts` | Inherited image previews, frozen ingredient reuse, staged attachment edits, copy-save retries. |
| Shared controls | `components/MealImageEditor.tsx`, `MealEditor.tsx`, `PhotoMeal.tsx` | Keep/change/remove/add for copied and existing meals, using the existing picker/upload path. |
| UI support | `MealUI.tsx`, `MealScreen.tsx`, `MealSummary.tsx`, image `ImageUpload.tsx`, four meal locale files | Test IDs, outdated notice, and translated image-editing controls. |

No dependency was added and no pre-existing migration was modified.

## API contract

All endpoints require the existing authenticated owner context. Storage keys and
copy manifests are never client inputs or response fields.

| Endpoint | Behavior |
| --- | --- |
| `POST /api/v1/meals/{id}/copy` | `MealPatch` body with at least one override, source `If-Match`, and `Idempotency-Key`. Returns 201, new meal body, `Location`, and revision ETag. |
| `PATCH /api/v1/meals/{id}` | Existing save path. Omitted image IDs preserve attachments; supplied IDs replace the ordered list; `[]` removes every image. Removing/replacing an image marked `processing` returns 409 `ANALYSIS_IN_PROGRESS`. Otherwise removed images become inaccessible immediately and receive erasure jobs. |
| `POST /api/v1/images` | Unchanged multipart validation/preparation path for replacement or additional images. No client metadata/storage-key bypass is introduced. |
| `GET /api/v1/meals/{id}` | Includes `image_analysis_results`, with result identity, associated image ID or null, input checksum, backend, payload, current/outdated status, copy provenance, and creation time. |

Copy inherits omitted ingredient and image arrays. `logged_at` defaults to now;
mobile explicitly supplies the selected occasion time. Other omitted metadata
inherits the source. Mobile continues its existing reset of notes and symptoms
when opening a new occasion, then submits those draft values.

For unchanged ingredients, copy accepts `{entry_id, reuse_snapshot: true}` against
the source revision. It copies frozen values without requiring an active food
catalogue record. Edited/new entries use the ordinary validated ingredient input.
New ingredient, nutrient-snapshot, and logical entry IDs are allocated, and
nutrition derivation/missing-entry references are remapped.

Retained source-image IDs are duplicated. Owned, unattached image IDs from the
existing upload endpoint may be supplied instead. Images attached to a different
meal are rejected with 409; foreign/missing/deleted images are rejected with 404.
The existing 10-image limit and ordering apply. Source revision mismatch is 412;
missing `If-Match` is 428; idempotency mismatch and expired copy are 409. Storage
failure is 503. Identical retries return the original persisted copy response.

Stored-result response fields are optional in mobile schemas/domain types for
compatibility with older response fixtures/backends. The updated server supplies
the array, including an empty array when there are no results. Analysis review
inputs and recognition-derived ingredients remain deferred as before.

## Lifecycle and decisions a-h

**a. Duplication and atomicity.** The server records fresh destination keys in an
owner-scoped reservation before storage I/O. It copies accepted bytes inside
object storage, then rechecks the source revision and atomically inserts the new
meal, images, ingredients, results, and idempotent response. Source edits/deletion
during copying prevent finalization. A failure cannot publish a partial meal.
Cleanup attempts to delete only the reservation's destinations. The reservation
remains durable if cleanup fails or the process dies. Reservations expire after
30 minutes; cleanup marks them abandoned under a row lock before erasure, so an
expired operation cannot subsequently adopt the objects. Abandoned manifests are
retained for repeated cleanup, including delayed writes. They currently have no
automatic pruning policy.

**b. Replacement without analysis.** Old result records are retained and projected
as outdated when their image no longer appears in the requested revision or is
deleted. The editor and saved summary display an outdated-analysis notice.
Ingredients are retained. Results do not overwrite ingredients.

**c. Removal.** Ingredients and nutrition snapshots remain. The editor says there
is no image and offers Add image; the saved summary retains ingredients/nutrition
without a photo. Previous results become outdated. Copying results without their
original image creates independent result rows with a null image association.

**d. Old object cleanup.** Replacement/removal immediately tombstones the removed
image and enqueues the existing deletion job in the revision transaction.
Physical erasure is deferred. Historical revisions retain image IDs, but content
reads for removed images return 404. Copy destinations have unique keys; the
source's active object is never a cleanup target. Existing meal deletion still
attempts immediate erasure after committing access revocation.

**e. In-flight locks.** The backend now rejects replacement/removal of a live
image whose persisted status is `processing`, returning 409
`ANALYSIS_IN_PROGRESS`. The check runs on locked image rows in the existing
transaction before access revocation or erasure work. Rejected edits roll back
candidate attachment changes and leave the revision unchanged. The shared
erasure guard also prevents bypassing it by deleting the entire meal.
Images in `failed` remain editable. Manual ingredient edits that retain the
processing image remain independent of this guard.

There is still no execution service that enters or exits `processing`, and the
guard does not expire that status. A future executor must add durable attempt
states/deadlines, guaranteed success/failure/timeout transitions, app-resume
reconciliation, and a blocking UI before enabling execution. Existing upload
`AnalysisJob` rows are legacy placeholders, not user consent to run analysis.

**f. Late results.** `store_result(owner, image_id, image_sha256, AnalysisResult)`
locks the meal and image and returns no result if the image is removed, no longer
current, checksum-mismatched, or the meal is deleted. This helper never invokes
an analyzer or edits ingredients. A future executor must additionally reject
expired/superseded attempts for the same unchanged image.

**g. Shared change-image path.** Copied and existing meals use the same controls,
picker, JPEG preparation, validated multipart upload, progress, and explicit
retry. Upload success stages a candidate; Use this image updates the draft.
Picker cancellation, backing out, or cancelling the meal edit preserves saved
attachments. There is no live re-analysis prompt under the revised scope.

**h. Entitlement.** No existing entitlement check was found. None was invented for
this task: live analysis remains unavailable for everyone. A future explicit
analysis action must enforce entitlement on the backend, then expose the
capability to mobile. Copying results and manually editing ingredients must not
depend on that future entitlement.

## Setup and operations

Apply the additive migration as the database schema owner, then reapply
`server/postgres/grant-local-app-privileges.sql`, following the existing backend
setup. The migration is additive; existing images, meals, ingredient revisions,
and placeholder jobs need no data rewrite.

Run the existing owner-scoped cleanup command periodically:

```bash
python manage.py purge_image_deletions --owner <account-public-uuid>
```

It now retries image erasure and expired/abandoned copy destinations. The
application does not schedule this command automatically. Storage failures leave
durable work available for another run.

## Test IDs

| ID | Element |
| --- | --- |
| `meal-image-{imageId}` | Attachment container. |
| `meal-image-change-{imageId}` | Change this attachment. |
| `meal-image-remove-{imageId}` | Remove this attachment from the draft. |
| `meal-image-add` | Add a photo. |
| `meal-image-camera` | Camera selection/retake. |
| `meal-image-gallery` | Gallery selection. |
| `meal-image-discard-selection` | Discard the local candidate. |
| `meal-image-settings` | Open camera settings after blocked permission. |
| `meal-image-upload` | Upload the candidate. |
| `meal-image-upload-retry` | Retry failed upload. |
| `meal-image-upload-loading` | Upload preparation/progress state. |
| `meal-image-confirm` | Use uploaded image / continue from original photo flow. |
| `meal-image-empty` | No-image editor state. |
| `meal-image-analysis-outdated` | Outdated-result notice. |
| `meal-back` | Meal-flow back/cancel navigation. |

There is no new analysis-loading test ID because no live analysis UI was added.

## Development verification

The isolated `veriwell-tests` Compose project supplied PostgreSQL 17 and MinIO.
The new migration applied successfully from an empty database. The existing
backend suite also exercised its disposable clean-database migration check.
Node 26.11.1 was selected explicitly for mobile checks.

| Check | Result |
| --- | --- |
| Backend `pytest -q` | 226 passed, 1 failed: obsolete contract-path count described above. One existing Sentry deprecation warning. |
| Mobile unit/component suite | 796 passed, 2 failed: obsolete clear-image-on-reuse assertions described above; 4 existing skips. |
| Mobile screen-flow integration suite | 10 passed. |
| Mobile locale/script/design-system checks | Passed before the aggregate command stopped at the unit failures. |
| Mobile `tsc --noEmit` | Passed. |
| Mobile lint | Passed. |
| Backend mypy | Passed, 124 source files. |
| Backend Ruff lint / format | Passed. |
| Django system / migration drift checks | Passed. |
| Real-storage API smoke | Passed, including a deleted source food: independent bytes/keys/rows, copied ingredients/results, idempotent retry, no extra analysis job, replace/remove, source isolation, stale-result rejection, deletion cleanup. |

The smoke check used a synthetic stored result through the persistence helper;
it did not execute recognition. It ran authenticated requests as the restricted
runtime role against actual PostgreSQL and MinIO, not a mocked storage adapter.
Local mobile check output is in `/tmp/veriwell-carryover-mobile.log`.
The separately run screen-flow output is in `/tmp/veriwell-carryover-integration.log`.

## QA findings and remaining fixes: 2026-12-02

This QA pass changed tests only. It assessed the original ticket and the latest
QA request, including entitlement and API locking. The code agrees with this
handover's earlier **no-live-analysis** implementation scope, but that scope does
not satisfy all original-ticket requirements. Unavailable analysis capabilities
are acceptance gaps, not passing entitlement or recovery checks. Do not enable a
live analyzer simply to make these checks green.

### Issues identified by QA before the implementation follow-up

Item 1 is resolved by the implementation follow-up below. Items 2-4 remain
deferred analysis-execution work under the user's narrowed scope; they are not
claims that live analysis has passed acceptance.

1. **Resolved: API image locking was missing.** At the original QA run, with an
   attached image's existing persisted `status` set to `processing`, authenticated
   `PATCH /api/v1/meals/{id}` requests with either a replacement `image_ids` array
   or `image_ids: []` returned **200** and changed the meal. The acceptance tests
   require **409**, an unchanged revision/attachment, and an unclaimed replacement
   upload. The shared erasure path in `server/images/services/meals.py` now enforces
   this state check on the backend. The unchanged regression tests are:
   `server/tests/test_meal_image_carryover.py::test_api_rejects_attachment_changes_while_image_is_processing[replace]`
   and `[remove]`. These tests use the real API and existing image state; they
   do not simulate an implemented executor or prove that analysis can start.
2. **Live analysis and entitlement enforcement are absent.** There is no explicit
   live analysis action, entitlement policy, or capability exposed to mobile.
   Entitled versus non-entitled behavior and optional, user-driven re-analysis
   therefore cannot be accepted. Any future action must check entitlement on the
   backend and bind its input to the current image/checksum. Copying must continue
   to copy ingredients/results without invoking or enqueuing analysis, regardless
   of entitlement. These remain unimplemented under the recorded narrowed scope.
3. **Failure/timeout recovery and blocking analysis UI are absent.** There are no
   durable execution attempts/deadlines, timeout recovery, app-resume reconciliation,
   or full-screen analysis state that blocks interactions. Add those guarantees
   before enabling execution, with API tests for lock release on success, failure,
   and timeout. The new failed-image-state tests show only that an image manually
   placed in `failed` can be edited; they do **not** prove an execution failure
   transitions state or releases a lock.
4. **Same-image expired/superseded attempts still need a result guard.** The current
   persistence helper rejects removed/replaced/deleted images and checksum
   mismatches, including races with attachment edits. It has no attempt identity
   or deadline, so it cannot distinguish late output from an expired/superseded
   execution against the same unchanged image. Add that check alongside the future
   attempt lifecycle and test it separately from image identity/checksum handling.

### Six acceptance criteria at the original QA run

These are automated results; physical-device acceptance remains outstanding.

| Criterion | QA result |
| --- | --- |
| 1. Carry the old image into a newly logged meal | Pass: independent image rows and storage keys, matching bytes, copied ingredients/nutrition/results. |
| 2. Leave the image unchanged | Pass: inherited preview IDs remain in the draft; save duplicates retained images without analysis. |
| 3. Change the image on a copy | Pass for picker/upload/retry, staged confirmation, cancellation, and saved attachment changes. Optional live re-analysis is unavailable. |
| 4. Edit ingredients and analyse the updated image | Partial: ingredient edits work with unchanged/replaced/removed/absent images; synthetic result persistence uses the updated image/checksum without overwriting ingredients. Actual user-driven re-analysis is unimplemented. |
| 5. Remove the image completely | Pass: ingredients remain editable, access is revoked, erasure is deferred, prior results become outdated, and the source meal remains intact. |
| 6. Change an already saved meal's image later | Pass for shared editor/upload controls and owner API edits; the same analysis/lock gaps apply. |

### Added coverage and its limits

- `server/tests/test_meal_image_carryover.py`: independent image/result/snapshot
  identities; exact frozen values with remapped references; deleted catalogue
  source reuse; isolation when either source or copy is replaced, removed, or
  deleted; no analyzer calls or new analysis jobs on copy; meals with no results
  or no images; ordered sets up to ten images; independent ingredient editing;
  authentication/ownership/preconditions; invalid attachment references;
  idempotent and concurrent retries; storage/DB failures; source edits/deletion
  during copy; reservation expiry; durable cleanup retries and delayed writes;
  owner isolation and result association constraints; stale-result rejection and
  actual concurrent result/edit races. Process-death cleanup is modeled with
  persisted reservations, not an actual killed process.
- `server/tests/test_image_storage.py`: private server-side copy request, no
  download/re-upload or source deletion, and SDK error mapping.
  `server/tests/test_migrations.py` now includes forced RLS on both new tables.
- `mobile/features/meals/MealImageEditor.test.tsx`: real shared editor and upload
  components with mocked picker/preparation/transport; explicit upload, failure
  and same-key retry, confirmation, attachment ordering, removal/addition,
  image-free editing, and outdated-result notice.
- Existing meal-state, hook, API, and mapping tests additionally cover isolated
  drafts, edited copied portions, cancellation, copy-specific transport,
  token-refresh replay, uncertain-write handling, stable retry keys, distinct
  draft keys, source-conflict reload retaining copy mode, and stored-result fields.
- The full existing upload/validation/content/deletion suites passed, subject to
  the documented assertion updates above. Copy/edit changes intentionally
  supersede the original upload handover's clear-images-on-reuse and retained
  access to removed historical attachments.

PostgreSQL and its restricted test role were real. Object storage was mocked in
this QA pass; the SDK copy contract was checked separately. The implementation
session's earlier MinIO smoke result above was not rerun by QA. Fresh authenticated
API responses were captured and passed the mobile production response validators;
that contract capture is not a real-storage copy test.

### QA verification results

These results are from the original independent QA run, before the processing
guard fix recorded in the implementation follow-up below.

| Check | Result |
| --- | --- |
| Full backend `pytest -q` | **278 passed, 2 failed**: only the processing replace/remove tests listed above. One existing Sentry deprecation warning. |
| Full mobile `npm test` | **879 passed**: 818 unit/component, 10 screen-flow, 18 script, 33 design-system. Four existing unit skips; locale checks passed. |
| Fresh mobile API contract validation | **1 passed**. Existing ignored-artifact package-name collision warning. |
| Mobile `tsc --noEmit` / lint | Passed. The relocated image-editor test also passed all five cases. |
| Backend mypy | Passed; 125 source files. |
| Backend Ruff lint / format | Passed; 147 files already formatted. |
| Django system check | Passed. |
| Clean-database migrations / migration drift | Passed. Drift check used the documented schema-owner role after the restricted role correctly could not read `django_migrations`. |
| Device / Maestro | Not run: Maestro CLI and KVM were unavailable. No new Maestro flow was added. |

Re-run the two originally failing cases from the repository root; they now pass
after the implementation follow-up:

```bash
docker compose --project-name veriwell-tests --env-file .env.test.example \
  -f compose.yaml -f compose.test.yaml run --rm web pytest -q \
  tests/test_meal_image_carryover.py::test_api_rejects_attachment_changes_while_image_is_processing
```

Run the full backend suite with the same command ending in `pytest -q` without
the node ID. Mobile checks ran with Node **26.11.1** using `npm test`,
`npm run typecheck`, `npm run lint`, and `npm run test:contract` against fresh
captured responses. See the backend setup for isolated test prerequisites.

## Implementation follow-up: 2026-12-02

Rechecked QA's findings against the implementation and reproduced both 200-versus-409
failures before editing. Added one guard in
`server/images/services/meals.py::enqueue_image_deletion`: a live image marked
`processing` cannot enter erasure. It returns 409 `ANALYSIS_IN_PROGRESS` within
the existing locked transaction. Replacement, removal, and deletion of the whole
meal share this boundary. Retaining the processing image does not block manual
ingredient edits; `failed` images remain replaceable/removable.

QA's test files and assertions were preserved. No migration, dependency, mobile
production change, analyzer, entitlement rule, or attempt lifecycle was added in
this follow-up. Processing-state expiry and guaranteed execution recovery still
need a future executor before live analysis can be enabled.

| Check | Follow-up result |
| --- | --- |
| QA processing replace/remove cases and failed-state edit cases | **4 passed**; previously 2 failed and 2 passed. |
| Full backend suite including independent QA coverage | **280 passed**, 0 failures, in 153.13 s. One existing Sentry deprecation warning. |
| Backend Ruff lint / format | Passed; 147 files already formatted. |
| Backend mypy | Passed; 125 source files. |
| Mobile / Maestro | Not rerun: this follow-up changes only backend erasure validation and this document. The original QA results and device limitations above still apply. |

The full backend run uses the isolated PostgreSQL test project with mocked
object storage. Local output: `/tmp/veriwell-carryover-qa-followup-backend.log`.

## Independent QA recheck after the processing guard: 2026-12-02

**The two original API failures are resolved. No new regression was found in the
tested no-live-analysis scope.** The implementation follow-up's guard and rollback
claims agree with the code and this independent run. This recheck changed only
`server/tests/test_meal_image_carryover.py` and this handover; no production code,
migration, dependency, or mobile assertion was changed.

The original replace/remove tests retain their assertions and now additionally
require the exact `ANALYSIS_IN_PROGRESS` error, unchanged object storage, retained
analysis jobs, no erasure jobs, and no extra meal revision or audit event. Their
obsolete comment describing an intentionally failing test was removed.

Ten new backend cases cover the guard's boundaries:

- Whole-meal DELETE cannot bypass the lock. A rejected deletion rolls back the
  meal tombstone, revision, audit event, and image changes; metadata/content remain
  accessible, and object-storage deletion is never called.
- Ingredient and metadata edits that retain the processing image succeed both
  with omitted `image_ids` and with the same explicit IDs. The image stays
  `processing`, its results remain current, and ingredients remain editable.
- Removing a different, non-processing attachment remains possible while keeping
  the processing image. A multi-image replacement that would remove a processing
  image rejects the entire edit, preserving all old attachments and leaving the
  uploaded candidate unattached, for either submitted image order.
- After a test explicitly changes `processing` to `failed` or `analyzed`, the
  rejected edit can retry with the original ETag and succeed. This verifies the
  guard's release condition, **not an automatic execution transition or timeout**.
- A tombstoned historical image with a stale `processing` status does not block
  deletion/erasure of its meal.
- Copying a processing source still makes independent bytes/keys/rows without
  calling an analyzer or adding an analysis job. The copied image starts as
  `uploaded`; deleting the copy leaves the source processing image and bytes intact.

The full rerun also retains the earlier copy/isolation, frozen snapshot,
image-free meal, independent ingredient editing, stale-result race, and original
upload/validation/content/deletion coverage. The six-criterion assessment above
is otherwise unchanged: criteria 1-3 and 5-6 have automated coverage for image
operations; criterion 4 remains partial because live re-analysis is unavailable.

### Current remaining issues

The passing suite establishes a persisted-state erasure guard, not a complete
analysis lifecycle. The following original-ticket requirements remain open:

1. **Guaranteed lock release on execution success, failure, or timeout.** There is
   no executor, durable attempt/deadline, automatic expiry, or app-resume recovery.
   A live row left in `processing` remains locked until its status is explicitly
   changed. The new state-reset tests must not be reported as timeout recovery.
2. **Explicit entitled-user analysis and its UI.** The analysis action, backend
   entitlement policy/capability, updated-image re-analysis prompt, and blocking
   full-screen analysis state remain absent. Entitled/non-entitled execution
   acceptance and actual updated-image recognition are still unverified.
3. **Expired/superseded results for the same unchanged image.** Image/checksum and
   replacement/deletion race guards still pass. Attempt identity/deadline checks
   are absent, so the persistence helper alone cannot reject that same-image case.

These are the existing deferred execution features, not newly discovered failures
of the copy/edit implementation. Full original-ticket acceptance remains open;
the recorded no-live-analysis scope has not been expanded by this QA recheck.
Device and real-storage limitations below also remain outstanding.

### Independent recheck results

All results below were rerun after the guard fix with Python 3.13, PostgreSQL 17,
the restricted test role, and Node 26.11.1. Storage was mocked; fresh contract
capture does not establish real-storage behavior.

| Check | Result |
| --- | --- |
| Full backend `pytest -q` | **290 passed, 0 failed**, 162.22 s. Includes the original two lock cases and ten new boundary cases. One existing Sentry deprecation warning. |
| Full mobile `npm test` | **879 passed**: 818 unit/component, 10 screen-flow, 18 script, 33 design-system. Four existing unit skips; locale checks passed. |
| Fresh mobile API contract validation | **1 passed** against newly captured authenticated API responses. Existing ignored-artifact package-name collision warning. |
| Mobile `npm run typecheck` / `npm run lint` | Passed. |
| Backend `mypy .` | Passed; 125 source files. |
| Backend `ruff check .` / `ruff format --check .` | Passed; 147 files already formatted. |
| Django `check` | Passed; no issues. |
| Clean-database migrations / migration drift | Passed; no changes detected. Drift check used the schema-owner role in the isolated test database. |
| Device / Maestro / real object storage | Not run. Maestro CLI and KVM remain unavailable; iOS/browser checks remain outstanding. |

Rerun all carryover/guard cases using the documented isolated stack:

```bash
docker compose --project-name veriwell-tests --env-file .env.test.example \
  -f compose.yaml -f compose.test.yaml run --rm web pytest -q \
  tests/test_meal_image_carryover.py
```

Temporary logs for this recheck are `/tmp/veriwell-carryover-recheck-backend.log`,
`/tmp/veriwell-carryover-recheck-mobile.log`,
`/tmp/veriwell-carryover-recheck-contract.log`,
`/tmp/veriwell-carryover-recheck-tsc.log`,
`/tmp/veriwell-carryover-recheck-mobile-lint.log`, and
`/tmp/veriwell-carryover-recheck-migrations.log`. They may not persist between
sessions; the results and reproduction commands above are the durable record.

## Pre-push integration verification: 2026-12-02

Rebased the focused carryover commits onto `origin/main` at `c782f990` before
pushing. The incoming meal/date validation and responsive navigation header were
retained alongside the copy state, image controls, and `meal-back` test ID.
The unrelated local `.gitignore` and image-upload handover edits were restored
unchanged and excluded from these commits.

| Check | Result on the combined code |
| --- | --- |
| Full backend `pytest -q` | **292 passed**, 0 failures, 208.07 s. One existing Sentry deprecation warning. |
| Full mobile `npm test` | **890 passed**: 828 unit/component, 11 screen-flow, 18 script, 33 design-system. Four existing unit skips; locale checks passed. |
| Fresh API contract capture and mobile validation | Backend capture **1 passed**; mobile validator **1 passed**. |
| Mobile TypeScript / lint | Passed. |
| Backend mypy / Ruff lint / format | Passed; 126 source files typechecked, 148 files already formatted. |
| Django system / migration drift checks | Passed; no issues or migration changes. |
| Device / Maestro / real object storage | Not rerun; the earlier limits still apply. |

Local output is in `/tmp/veriwell-carryover-prepush-backend.log`,
`/tmp/veriwell-carryover-prepush-mobile.log`, and
`/tmp/veriwell-carryover-prepush-contract.log`.

## Remaining validation and operational limits

The deferred execution features and missing acceptance coverage above remain
open. Additional validation still needed includes disabled-provider source reuse,
actual process interruption during copying, real-storage copy/cleanup failures,
and physical-device account switches/navigation with inherited photos. Add a
small deterministic Maestro set
against real Django/PostgreSQL/storage, retaining persistence checks. Android
photo fixtures/flows, iOS camera/codec, and browser picker checks remain outstanding.

Unsaved drafts still do not survive app death. Abandoned ordinary uploads,
including candidates discarded before meal save, retain the existing orphan
limitation; durable copy reservations cover newly copied objects only. Cleanup
requires operational scheduling and abandoned-manifest retention management.
Versioned-bucket erasure and recall of downloaded device copies remain outside
the existing storage guarantees. No production deployment/migration was run.
