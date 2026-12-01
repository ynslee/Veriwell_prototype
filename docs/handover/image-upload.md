# Image upload and meal-photo handover

Last independently audited: **2026-11-27**, against application baseline
`688665ed68a5380de20f65c5aee8f0111431345a`, with the test additions below.
This document describes the current implementation. Earlier inventories and
verification snapshots remain available in Git history.
Development follow-up: **2026-11-30**; current check results are recorded at the
bottom of this document.

## Current status and agreed scope

**Per-meal image listing, display, and deletion are implemented and pass the
automated audit.** No functional regressions were found in the tested scope.
The former expected-failure meal lifecycle regression is now a normal passing
test. The agreed upload and meal-photo lifecycle is complete in code; real-device
acceptance and production hardening remain incomplete. Analysis is still
unimplemented, as requested.

- Users explicitly upload a camera/gallery photo, then save its ID with a meal.
- Meal list/detail responses contain that revision's ordered image IDs. The app
  displays protected photos within the respective meal's details.
- Each image belongs to at most one meal owned by the same account. Up to 10
  unique, live image IDs are accepted per meal revision.
- Deleting a meal revokes access to all its current and historical attachments
  and erases their storage objects. Other meals' photos remain untouched.
- Standalone image collection/gallery and image-delete endpoints or UI are
  outside the agreed requirements. Their absence is not a missing feature.

The independent audit added **27 cases across five test files**, without changing
production code, migrations, or dependencies. The development follow-up resolves
its backend typing findings and retains those regression tests in focused commits.
The pre-existing `.gitignore` edits are unrelated and remain untouched.

## Start here in the next dev session

Read the root, server, and mobile `AGENTS.md` files first. For design/setup context,
see [image uploads](../image-uploads.md), the
[meal API](../meal-logging/api.md), [backend setup](../../server/README.md), and
[mobile setup](../../mobile/README.md).

Suggested next work:

1. Exercise camera permissions, decoding, saved-meal display, and cache cleanup
   on real iOS/Android devices and a browser. Mocked adapters do not prove these.
2. Before production use, define automatic erasure-job retries, abandoned-upload
   reconciliation, account erasure, ingress limits, and versioned-bucket cleanup.
3. Implement analysis only as separately scoped work: claim jobs, enforce valid
   status transitions, handle deletion races, and persist results separately.

The five backend mypy errors from the independent audit are resolved; see the
development follow-up below. No additional listing/deletion feature was missing
from the agreed scope on reinspection.

Preserve ownership, immutable revision ordering, retry idempotency, and storage
I/O outside DB transactions. Do not edit existing migrations. The unused
presigned-upload definitions in the meal contract describe a future design;
they are not the current multipart API.

## Code map

Paths below are relative to the repository root.

| Area | Main files | Responsibility |
| --- | --- | --- |
| Upload API | `server/images/views.py`, `serializers.py`, `urls.py` | Authenticated multipart upload and owned metadata/content reads. |
| Validation/storage | `server/images/validation.py`, `uploads.py`, `storage.py` | Validate actual content, bound bytes/pixels, and access private object storage. |
| Backend typing configuration | `server/pyproject.toml` | Retain application checks while allowing imports from the untyped boto3/botocore SDK packages. |
| Upload transaction | `server/images/services/__init__.py` | Owner context, stable retry IDs, metadata/job insertion, failed-upload cleanup. |
| Meal attachment/erasure | `server/images/services/meals.py`, `server/meals/services.py`, `server/meals/views.py` | Bind images, retain revision IDs, commit revocation/jobs, then erase objects. |
| Persistence | `server/images/models.py`, `server/meals/models.py` | Image metadata/tombstones, analysis/deletion jobs, immutable meal revisions. |
| Recovery command | `server/images/management/commands/purge_image_deletions.py` | Retry pending erasures for one owner. |
| Upload transport/preparation | `mobile/features/images/api/imageApi.ts`, `imageBody*`, `services/prepareImage.ts` | JPEG preparation, multipart upload, progress, one token-refresh replay. |
| Upload state | `mobile/features/images/hooks/useImageUpload.ts`, `components/ImageUpload.tsx` | Manual retry, duplicate guard, cancellation, successful-ID callback. |
| Meal draft/save | `mobile/features/meals/hooks/useMealFlow.ts`, `services/meals.ts`, `components/PhotoMeal.tsx` | Retain IDs across navigation/save/edit; clear them for reused meals. |
| Protected display | `mobile/features/images/api/imageContentApi.ts`, `storedContent*`, `hooks/useMealImageContent.ts`, `components/MealImages.tsx` | Authenticated reads, local copies, loading/error/retry, lifecycle cleanup. |
| Meal display | `mobile/features/meals/components/MealSummary.tsx` | Pass only the displayed meal's IDs to protected rendering. |

The lifecycle migrations are
`server/meals/migrations/0003_mealrevision_image_ids.py` and
`server/images/migrations/0003_meal_attachments_and_deletion_jobs.py`.
Existing installations must run migrations and reapply
`server/postgres/grant-local-app-privileges.sql`.

## API contract

All routes below require JWT bearer authentication and have no trailing slash.
Ownership comes from the authenticated account, not client-provided metadata.

| Endpoint | Contract |
| --- | --- |
| `POST /api/v1/images` | Multipart `file` plus UUID `Idempotency-Key`; returns 201 with metadata, `Location`, and `Cache-Control: private, no-store`. Identical live replays also return 201. |
| `GET /api/v1/images/{id}` | Owner's live image metadata, with `private, no-store`. |
| `GET /api/v1/images/{id}/content` | Original accepted bytes, detected content type, stored length, `private, no-store`, `nosniff`, and attachment disposition. |
| `POST /api/v1/meals`, `PATCH /api/v1/meals/{id}` | Up to 10 unique, live, owned `image_ids`, ordered in the revision. PATCH requires current `If-Match`; omitting IDs preserves them. |
| `GET /api/v1/meals`, `GET /api/v1/meals/{id}` | Only the owner's meals, including each returned revision's ordered image IDs. |
| `DELETE /api/v1/meals/{id}` | First deletion requires current `If-Match`. Returns 204 after object cleanup, or 503 after access revocation if storage fails. Repeated DELETE retries pending work without a new ETag. |

Image metadata contains exactly `id`, `content_type`, `size`, `width`, `height`,
`status`, and `created_at`. Owner, storage key, digest, and upload retry ID are not
exposed. Image-view errors handled by DRF use
`{"error":{"code":"...","message":"...","details":{...}}}`.

| Condition | Expected result |
| --- | --- |
| Missing/invalid auth | 401 `AUTHENTICATION_REQUIRED`. |
| Missing, foreign, or deleted image ID | 404 `NOT_FOUND` for metadata/content; missing/foreign/deleted attachment references also return 404. |
| Image already bound to another meal | 409 `IMAGE_ALREADY_ATTACHED`. |
| Different valid bytes with an existing upload retry ID | 409 `IDEMPOTENCY_MISMATCH`. |
| Valid-file replay of a deleted upload ID | 409 `RESOURCE_DELETED`; tombstones prevent resurrection. |
| Invalid retry header; empty/missing/corrupt/unsupported file; excessive pixels | 422 `VALIDATION_ERROR`. |
| Multipart file bytes over limit, or early request-length guard | 413 `IMAGE_TOO_LARGE`. The request guard permits 65,536 bytes of multipart overhead. |
| Independent validator reads zero bytes or more than the limit | 422 `VALIDATION_ERROR`; separate from the streaming 413 guard. |
| Missing bucket or caught S3 put/get/delete error | 503 `IMAGE_STORAGE_UNAVAILABLE`. Missing content behind an existing row also maps to 503. |
| Missing/stale first-delete revision | 428 `PRECONDITION_REQUIRED` / 412 `REVISION_CONFLICT`; no storage deletion. |

Upload throttling is 20/minute per authenticated user, per process; exceeding it
returns 429 `REQUEST_FAILED`. It is not a distributed quota and has no direct
throttle regression test. Malformed multipart/media-type handling and malformed
UUID routing errors also lack dedicated coverage.

### Validation, persistence, and ownership

- Actual content determines type; wrong extensions/MIME headers do not reject a
  valid supported image. JPEG, PNG, WebP, and HEIF map to `image/jpeg`, `image/png`,
  `image/webp`, and `image/heic`. GIF, SVG, AVIF, and multiple frames are rejected.
- Default byte limit is **10 MiB (10,485,760 bytes)**; equality is allowed.
  Validation reads at most limit + 1 bytes, ignoring declared file size.
- Default decoded-pixel limit is **25,000,000**. Pillow verification, full decoding,
  and decompression-bomb rejection run server-side. Dimensions follow EXIF
  orientation; stored bytes retain the original EXIF/content.
- Keys are `images/{owner.public_id}/{fresh UUID}`. PostgreSQL stores metadata,
  keys, and SHA-256, never image bytes. No public ACL is requested; deployment
  must still keep the bucket private.
- Object upload precedes a short owner-scoped transaction inserting the image
  and one `AnalysisJob`. Concurrent same-ID retries converge on one image/job;
  extra objects and failed finalizations are cleaned up.
- Images, analysis jobs, and deletion jobs use forced PostgreSQL RLS. Owner
  context is transaction-local; unscoped reads under the restricted role are empty.

### Deletion semantics

Meal deletion locks the meal and its associated images, including historical
attachments omitted from the current revision. In one transaction it appends the
deleted meal revision, sets image `deleted_at`, removes pending analysis jobs,
and creates `ImageDeletionJob` rows. Only after commit does it call object storage.

Meal/history and image metadata/content reads are then inaccessible, even if
storage fails. Each confirmed object deletion sets `purged_at` and removes its
cleanup job. Image tombstones and immutable revision IDs remain in PostgreSQL.
A 503 means cleanup needs retry, not that the meal is still active.

Removing an image from a meal edit preserves its historical association; it
cannot move to another meal. Deleting the meal erases those historical objects.
Other meals' images remain available. No automatic retry scheduler is configured.
Retry the same meal DELETE or run, in the intended local stack:

```bash
docker compose --project-name veriwell-image-qa --env-file .env.example exec web \
  python manage.py purge_image_deletions --owner ACCOUNT_PUBLIC_UUID
```

The command retries pending jobs for that owner only. It does not erase active
images. Erasure is orchestrated through meal DELETE; direct model/database or
account deletion is not an object-storage erasure workflow. S3 DeleteObject does
not establish physical erasure of older object versions or override
retention/object-lock policies.

### Mobile lifecycle

Native camera permission can be granted, denied, or blocked; blocked UI offers
Settings. Gallery uses the system single-image picker without broad library
permission. Cancellation preserves the prior selection. Native selections are
copied into app-owned cache; interrupted picker results are not silently attached.

Explicit upload decodes with 2048px bounds, resizes the longest edge if necessary
without requesting upscaling, and saves JPEG at quality 0.85. UI progresses through
preparing, uploading, validating/saving, success, or manual retry. A 100% transfer
event alone is not success; the response must validate against the runtime schema.

Failures retain prepared bytes and the retry UUID while controls remain mounted.
Duplicate submissions and automatic mutation retries are disabled. A 401 permits
one refresh/replay with the same body/ID. Each XHR attempt has a 120-second timeout.
Unmount aborts transfer and discards prepared files/Blob URLs; late preparation
results are discarded too.

Successful IDs are copied to the parent meal draft. Revisiting the photo step
keeps success without uploading again; real-mode Continue requires upload success.
Replacement/removal drops that selection's ID from the draft. Editing preserves
saved IDs; reuse clears them. There is no persisted draft or restart recovery.

Meal images are fetched with bearer auth, `cache: no-store`, one refresh replay,
and a 120-second content timeout. Rendering uses a temporary native file or browser
Blob URL. View/image/account changes release copies and abort reads; late copies
are released. Read/decode failures offer retry. Real codec/OS behavior remains
unverified by mocked tests. Mock mode retains local previews and sample analysis.

## Test coverage and QA regressions

The independent audit added the cases in these five test files. The development
follow-up also removes the obsolete SDK import suppression from
`server/tests/test_image_storage.py`; its eight test cases are unchanged.
No new test dependencies were added.

| File | Added cases | Behavior covered |
| --- | --- | --- |
| `server/tests/test_meal_images.py` | 10 | Per-owner/per-meal listing and order; rejected edit rollback; exact 10-image limit; omitted PATCH IDs; enqueue rollback; committed revocation before erasure; edit/delete race. |
| `mobile/features/images/api/imageContentApi.test.ts` | 7 | Bounded auth refresh, missing auth, timeout, refresh cancellation, network/cache errors. |
| `mobile/features/images/api/storedContent.test.ts` | 5, new file | Exact native bytes/cache path, idempotent release, partial-file cleanup, unreadable response, browser Blob revocation. |
| `mobile/features/images/MealImages.test.tsx` | 4 | Ordered current images, removed-copy cleanup, account/sign-out cleanup, decode retry. |
| `mobile/features/meals/components/MealSummary.test.tsx` | 1 | Only the displayed meal's IDs reach protected rendering; mock/empty meals omit it. |

Other relevant suites:

| File(s) | Coverage / boundary |
| --- | --- |
| `server/tests/test_images.py` (33), `test_image_validation.py` (6), `test_image_storage.py` (8) | Upload/metadata/auth/RLS/retry, validation limits/codecs, storage errors. PostgreSQL/Pillow are real; storage is fake/mocked. |
| `server/tests/test_meal_flows.py::test_meal_images_are_retrieved_with_their_meal_and_erased_when_it_is_deleted` | Passing full meal lifecycle regression; no xfail remains. |
| `server/tests/test_meal_images.py` (18) | Attachment ownership/conflict/history, erasure/recovery, rollback, limits, concurrency, owner FK. |
| `server/tests/test_migrations.py` | Empty-database migrations, forced RLS including deletion jobs, and runtime grants. |
| `mobile/features/images/api/imageApi.test.ts` (21), `imageBody.test.ts` (3) | Upload/auth/progress/cancellation/response validation and native/browser multipart arguments. |
| `mobile/features/images/services/prepareImage.test.ts` (6), `hooks/useImageUpload.test.tsx` (4), `ImageUpload.test.tsx` (12) | JPEG bounds/options/release, upload retry/lifecycle, parent-ID callback/remount success. Preparation and transport mocked. |
| `mobile/features/images/api/imageContentApi.test.ts` (14), `storedContent.test.ts` (5), `MealImages.test.tsx` (6) | Protected reads, local copies, cleanup, rendering/account isolation. Network/filesystem/native boundaries mocked. |
| Meal API/service/flow/summary tests | Save/edit retain IDs, reuse clears them, navigation keeps success, displayed meal selects its own images. |
| Meal picker/file/hook/component tests | Permissions, cancellation/interruption, gallery/camera options, owned-cache cleanup, Settings guidance. |

## Latest verification: 2026-11-27

Node **26.11.1**, Python **3.13**, PostgreSQL **17**, using the isolated
`veriwell-tests` Compose project and its restricted test role. This audit used
mocked object storage, not live S3/MinIO.

| Check | Result |
| --- | --- |
| Full backend `pytest -q` | **227 passed, 0 failed, 0 skipped, 0 xfailed**, 105.24 s. One existing Sentry deprecation warning. |
| Full mobile `npm test` | **798 unit/component + 10 screen-flow + 18 script + 33 design-system tests passed** (859 total); 4 existing unit skips. Locale checks passed. |
| Focused mobile suites, shuffled with seed `20261127` | **59 passed**, 6 suites; no order-dependent failure observed. |
| Mobile `npm run typecheck` / `npm run lint` | PASS; no TypeScript errors or lint findings. |
| Backend `ruff check .` / `ruff format --check .` | PASS; 143 files formatted. |
| Backend `python manage.py check` / `makemigrations --check --dry-run` | PASS; no system-check issues or migration drift. |
| Backend `mypy .` | FAIL: five existing errors in three unchanged production files; details below. |

The four existing skips are two web-only trend cases and two disabled glucose
edit cases. `npm test` excludes device E2E and the contract-capture suite.

One accidental overlap between independent backend pytest processes caused shared
test-database collisions. Those runs were discarded; the reported backend result
is the clean serial rerun. Run only one pytest process against this database.

Backend typing findings from that audit (resolved on 2026-11-30):

- `server/images/validation.py:36`: optional Pillow `image.format` passed to a
  dictionary expecting a string key.
- `server/images/storage.py:3-5`: three missing typing-marker/stub errors for boto3
  and botocore imports.
- `server/images/management/commands/initialize_image_storage.py:1`: another
  untyped botocore import.

The earlier implementation handover reported a successful real MinIO/PostgreSQL
meal attachment/deletion smoke and web/iOS/Android bundle export on **2026-11-25**.
These were not rerun in this independent audit and do not establish device behavior.
Whole-API schema generation previously failed on translation views without
inferable serializers; it was not rerun either.

Latest local evidence is under `/tmp/veriwell-lifecycle-audit-` with suffixes
`backend-full.log`, `mobile-full.log`, `backend-focused.log`,
`mobile-focused.log`, `mobile-shuffled.log`, `typecheck.log`, `mobile-lint.log`,
`backend-checks.log`, and `backend-typecheck.log`. These are temporary local files,
not repository artifacts. Files marked `overlap-invalid` are not passing evidence.

## Reproduce automated checks

From repository root, with Docker/Compose available:

```bash
qa_tests() {
  docker compose --project-name veriwell-tests --env-file .env.test.example \
    -f compose.yaml -f compose.test.yaml "$@"
}
qa_tests build web
qa_tests up -d --wait db
# Run serially; each pytest invocation owns the same test database.
qa_tests run --rm --no-deps web pytest -q
qa_tests run --rm --no-deps web pytest tests/test_images.py tests/test_meal_images.py tests/test_meal_flows.py -q
qa_tests run --rm --no-deps web ruff check .
qa_tests run --rm --no-deps web ruff format --check .
qa_tests run --rm --no-deps web python manage.py check
qa_tests run --rm --no-deps web python manage.py makemigrations --check --dry-run
qa_tests run --rm --no-deps web mypy .
# Preserve the test volume when finished.
qa_tests down
```

Tests require real PostgreSQL/migrations and a NOSUPERUSER/NOBYPASSRLS role.
SQLite and disabled migrations are rejected. These commands do not start object
storage; image API tests fail if they construct a real SDK client. The usual
`make test-backend PYTEST_ARGS=-q` also works, but starts Compose dependencies.

Use Node 26 from `mobile/.node-version`, then:

```bash
cd mobile
npm ci
npm test
npm run typecheck
npm run lint
npx jest --runInBand --runTestsByPath \
  features/images/MealImages.test.tsx \
  features/images/api/imageContentApi.test.ts \
  features/images/api/storedContent.test.ts \
  features/meals/components/MealSummary.test.tsx \
  features/images/ImageUpload.test.tsx \
  features/meals/hooks/useMealFlow.test.tsx \
  --randomize --seed=20261127
```

## Manual device/storage validation

Use a separate local stack and synthetic accounts. Follow backend setup to create
roles, apply migrations, and grant runtime privileges. Include the two lifecycle
migrations named above and keep the same Compose project for all setup commands.

```bash
docker compose --project-name veriwell-image-qa --env-file .env.example up -d --build
# After applying roles, migrations, and grants from server/README.md:
curl --fail http://127.0.0.1:8000/health/ready
cd mobile
EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:8000 EXPO_PUBLIC_USE_MOCKS=false npm run web
```

For Android emulator use `http://10.0.2.2:8000`; iOS simulator on macOS can use host
loopback. Rebuild native clients for image-manipulator. Physical devices need the
mobile README's LAN override and an allowed/reachable API host. Local Compose
binds the API to loopback, not the LAN, by default.

1. Sign in, start a meal, pick a photo, and verify selection alone does not upload.
2. Upload; check preparation, progress, validation wait, failure/retry, and success.
   Exercise denied/blocked camera permission and Settings recovery on both OSes.
3. Add an ingredient/portion, save, and reopen meal details. With an empty
   catalogue, create a custom ingredient. Confirm the photo displays only there.
4. Save a second meal with another photo. Verify edits retain IDs, reuse clears
   them, and list/detail responses keep images with their owner and meal.
5. Delete the first meal. Confirm its metadata/content endpoints return 404,
   its object is absent from storage, repeated DELETE is 204, and the second
   meal/photo remains available. Foreign-owner deletion must be 404.
6. Simulate storage failure: verify 503, immediate access revocation, durable jobs,
   then recovery through repeated DELETE and the owner-scoped purge command.
7. Navigate away, replace photos, switch accounts, and sign out during transfers
   and content reads. Check local file/Blob cleanup and absence of stale photos.

Stop that stack with the same project/env-file and `down`; preserve volumes unless
intentionally removing synthetic data. Compose forwards `IMAGE_MAX_BYTES` but
needs an explicit environment override for `IMAGE_MAX_PIXELS`. The mobile size
hint describes the default limit. Bucket bootstrap requires DEBUG; production
must provision storage separately and omit the local bootstrap command.

## Remaining limits and extension points

- No real-device camera/decoder/cache test, live AWS/R2 deployment, versioned-object
  erasure, ingress/load test, or contract-capture rerun was performed in this audit.
- Unattached abandoned uploads and process death between storage write and DB
  commit can leave orphans. There is no reconciliation/retention scheduler,
  account-erasure workflow, distributed quota, or global upload concurrency limit.
- Application byte guards do not replace proxy/ASGI body-size, temporary-disk,
  timeout, and concurrency limits. Duplicate multipart file fields lack dedicated
  coverage; the handler counts bytes across file parts.
- SDK client-initialization failures outside the adapter's caught operations can
  surface as 500. Missing credentials/invalid endpoint initialization are not
  tested. Bucket privacy, encryption, and retention are deployment concerns.
- Server originals retain EXIF. No malware scanner/moderation, signed downloads,
  or range-read API exists. Native/browser HEIC support remains platform-specific.
- Draft state and uncertain-upload retry IDs do not survive app death. Downloaded
  copies cannot be recalled by server deletion; crashes can leave OS cache files.
  `useImageUpload` assumes keyed photo/account remounts.
- `Image.status` allows `uploaded`, `processing`, `analyzed`, and `failed`, but only
  initial `uploaded` behavior is implemented. There is no transition-order rule.
  Deletion uses separate `deleted_at`/`purged_at` fields.
- `ImageAnalyzer` and `AnalysisResult` in `server/images/analysis.py` are extension
  points; the default analyzer raises `NotImplementedError`. `AnalysisJob` has no
  worker claim/attempt/completion state or results model. Future workers need
  deliberate owner context/role setup, must honor `deleted_at`, and must remain
  decoupled from upload. Meal writes still reject nonempty analysis-review arrays.
- Multipart through Django remains the chosen transfer design. Presigned upload
  sessions, quarantine, validation workers, and promotion are future work described
  in [image uploads](../image-uploads.md), not implemented endpoints.

## Development follow-up and verification: 2026-11-30

Rechecked the handover against the upload, meal attachment/deletion, and mobile
display implementations. No missing listing/deletion behavior was identified
within the agreed per-meal scope. This does not establish real-device acceptance
or production readiness; the limits above still apply. Analysis remains
deliberately unimplemented.

Resolved the five backend mypy findings:

- `server/images/validation.py` now maps a missing Pillow format to an unsupported
  format, preserving the existing validation rejection.
- `server/pyproject.toml` permits missing typing metadata only for boto3/botocore
  imports, alongside the existing DRF policy. SDK call signatures remain untyped;
  this is not SDK type coverage. No dependency was added.
- `server/tests/test_image_storage.py` drops its now-redundant import suppression.

Focused commits: `252cdb96` (typing fix), `ea6e6c1f` (10 backend regression cases),
and `feb24fab` (17 mobile regression cases). No migration was added or modified.
The unrelated `.gitignore` edits remain uncommitted.

Checks ran with Node 26.11.1, Python 3.13, and PostgreSQL 17 using the isolated
`veriwell-tests` Compose project and restricted database role. Storage was mocked.
No device, live object-storage, bundle-export, or contract-capture checks were
rerun in this follow-up.

| Check | Result |
| --- | --- |
| Full backend `pytest -q` | **227 passed, 0 failed, 0 skipped, 0 xfailed**, 120.95 s. One Sentry deprecation warning. |
| Full mobile `npm test` | **859 passed, 0 failed**: 798 unit/component + 10 screen-flow + 18 script + 33 design-system. Four existing unit skips; locale checks passed. |
| Mobile `npx tsc --noEmit` | PASS; 0 errors. |
| Mobile `npm run lint` | PASS; 0 findings. |
| Backend `mypy .` | PASS; no issues in 122 source files. |
| Backend `ruff check .` / `ruff format --check .` | PASS; 143 files already formatted. |
| Backend `python manage.py check` | PASS; 0 issues. |
| Backend `python manage.py makemigrations --check --dry-run` | PASS; no migration drift. |

Temporary local evidence: `/tmp/veriwell-image-followup-backend.log`,
`/tmp/veriwell-image-followup-mobile.log`, `/tmp/veriwell-image-followup-tsc.log`,
`/tmp/veriwell-image-followup-mobile-lint.log`, and
`/tmp/veriwell-image-followup-checks.log`. These are not repository artifacts.

## Device-test setup finding: 2026-12-01

The reported `POST /api/v1/images` returned 500 because PostgreSQL had no `images`
table. Inspection of the running local `veriwell` project confirmed that all three
image migrations and `meals.0003_mealrevision_image_ids` were unapplied. This was a
database setup failure, not evidence of a device picker/codec failure.

Applied those four migrations using the database administrator, then reapplied
`server/postgres/grant-local-app-privileges.sql`. Verified:

- `migrate --check` passes with no pending migrations.
- The runtime role remains `veriwell_app`, without superuser or RLS bypass.
- Runtime queries against images, analysis jobs, deletion jobs, and meal revision
  image IDs succeed. These unscoped queries do not verify owner-specific results.
- The configured storage bucket answers `HeadBucket` successfully; object
  upload/read/delete operations were not exercised in this repair.

Restarting containers does not apply migrations. Existing local databases need
the migration and grant steps in [backend setup](../../server/README.md#migrations-and-checks).
No application code or existing migration changed; automated suites were not
rerun for this environment repair. The phone upload must be retried, and its
end-to-end outcome is still unverified here.
