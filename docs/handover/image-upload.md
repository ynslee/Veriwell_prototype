# Image upload QA handover

Application audited on 2026-11-25 at commit `2359cce3`. Implementation spans commits
`30b8fbe4` through `2359cce3`. The subsequent QA follow-up changes tests and this
handover only; it does not implement the missing meal-image lifecycle.
Statements below describe inspected code unless labelled **verified**, **not
verified**, or **risk**. Fresh automated results are recorded at the bottom.

## 1. Summary

Authenticated users can explicitly upload a camera/gallery photo from the meal
photo screen, with JPEG preparation, progress, and manual retry. Django validates
the actual file, writes its bytes to private S3-compatible storage, and persists
owner-scoped metadata plus one pending analysis-job row. Multipart through Django
was chosen for simpler implementation while the app has no users; presigned
uploads and separate validation workers are the documented future alternative
for the multi-year target of seven million daily uploads. Uploads are independent
account resources: meal attachment and actual analysis are not implemented.

### Clarified point and QA finding: meal-photo lifecycle is incomplete

**The clarified QA acceptance criterion is that a photo belongs to a meal, is
returned with that meal, and is erased when that meal is deleted, without deleting
photos belonging to another meal. Standalone upload success does not establish
that this workflow is complete.**

The regression test
`server/tests/test_meal_flows.py::test_meal_images_are_retrieved_with_their_meal_and_erased_when_it_is_deleted`
uploads two valid independent images, then tries to create a meal with one
`image_ids` entry. The current API returns **422 / `VALIDATION_ERROR`**, so the
test records a **strict expected failure**, restricted to its custom
`MealImageAttachmentUnavailable` exception. An unrelated setup/assertion failure
is not accepted as this known gap, and unexpected success fails the suite.

The later assertions specify meal retrieval, owner isolation, image erasure,
unrelated-image preservation, and repeated deletion. **They are not reached on
the current implementation and are not verified by the expected-failure result.**
No meal association or object erasure was added in this QA follow-up. Actual image
analysis remains outside the implemented functionality.

## 2. Files changed

Inventory of the seven original implementation commits, followed by the QA test
changes. A = added; M = modified. Picker/auth application helpers remain unchanged.
The pre-existing, uncommitted `.gitignore` changes are unrelated and excluded.

### Mobile

| Path | Change | Purpose |
| --- | --- | --- |
| `mobile/features/images/types.ts` | A | Runtime response schema, domain/transport types, and upload error class. |
| `mobile/features/images/api/imageApi.ts` | A | Authenticated XHR multipart upload, progress, timeout, and one token-refresh replay. |
| `mobile/features/images/api/imageApi.test.ts` | A | Transport behavior using mocked XHR and multipart-body creation. |
| `mobile/features/images/api/imageBody.native.ts` | A | React Native URI-backed multipart file part. |
| `mobile/features/images/api/imageBody.ts` | A | Browser URI fetch, Blob, and multipart file part. |
| `mobile/features/images/api/preparedFiles.native.ts` | A | Delete prepared files under the Expo cache directory. |
| `mobile/features/images/api/preparedFiles.ts` | A | Revoke prepared browser Blob URLs. |
| `mobile/features/images/services/imageService.ts` | A | Re-export the API factory through the service layer. |
| `mobile/features/images/services/prepareImage.ts` | A | Decode/downsample, resize if needed, and encode JPEG. |
| `mobile/features/images/services/prepareImage.test.ts` | A | Mocked landscape/portrait/no-upscale manipulation cases. |
| `mobile/features/images/hooks/useImageUpload.ts` | A | Preparation, stable retry ID/bytes, progress, duplicate guard, and cancellation. |
| `mobile/features/images/hooks/useImageUpload.test.tsx` | A | Retry, duplicate submission, unmount, and late-preparation cleanup tests. |
| `mobile/features/images/hooks/useAppImageApi.ts` | A | Connect the API to the current auth session and configured origin. |
| `mobile/features/images/components/ImageUpload.tsx` | A | Upload/retry controls and preparing/progress/validation/success/error messages. |
| `mobile/features/images/ImageUpload.test.tsx` | A | Controls test covering transfer progress, validation wait, failure, retry, and success. |
| `mobile/features/meals/components/PhotoMeal.tsx` | M | Render upload controls for a selected photo outside mock mode. |
| `mobile/src/i18n/locales/en/meals.json` | M | English upload messages. |
| `mobile/src/i18n/locales/fi/meals.json` | M | Finnish upload messages. |
| `mobile/src/i18n/locales/sv/meals.json` | M | Swedish upload messages. |
| `mobile/src/i18n/locales/de/meals.json` | M | German upload messages. |

### Backend

| Path | Change | Purpose |
| --- | --- | --- |
| `server/images/__init__.py` | A | Images package marker. |
| `server/images/apps.py` | A | Django app configuration. |
| `server/images/models.py` | A | Image metadata and one-to-one pending analysis-job models. |
| `server/images/analysis.py` | A | Analysis protocol/result type and unimplemented default function. |
| `server/images/validation.py` | A | Byte/content/format/frame/pixel/decode validation and oriented dimensions. |
| `server/images/uploads.py` | A | Multipart file-byte accounting and 413 exception. |
| `server/images/storage.py` | A | Private S3 put/get/delete adapter and 503 exception. |
| `server/images/services/__init__.py` | A | Owner transaction context, idempotent finalization, job creation, and cleanup. |
| `server/images/serializers.py` | A | File validation, UUID header validation, and read-only response fields. |
| `server/images/views.py` | A | Upload, owned metadata, and owned content views. |
| `server/images/urls.py` | A | Three routes; upload excluded from automatic request transactions. |
| `server/images/management/__init__.py` | A | Management package marker. |
| `server/images/management/commands/__init__.py` | A | Management-command package marker. |
| `server/images/management/commands/initialize_image_storage.py` | A | DEBUG-only private local bucket bootstrap. |
| `server/common/api_errors.py` | M | Apply the existing error envelope to image routes. |
| `server/tests/test_images.py` | A | Original 23 backend cases; extended to 33 in the QA follow-up below. |
| `server/tests/test_migrations.py` | M | Include both new tables in fresh-database forced-RLS assertions. |

### Migrations

| Path | Change | Purpose |
| --- | --- | --- |
| `server/images/migrations/__init__.py` | A | Migration package marker. |
| `server/images/migrations/0001_initial.py` | A | Generated tables, fields, index, uniqueness, and positive-value/status constraints. |
| `server/images/migrations/0002_owner_isolation.py` | A | Reversible forced-RLS policies for images and their jobs. |

### Config and documentation

| Path | Change | Purpose |
| --- | --- | --- |
| `compose.yaml` | M | Private local storage, credentials/limits, volume, health dependency, and bucket bootstrap. |
| `server/storage/Dockerfile` | A | Build local MinIO from pinned upstream source. |
| `server/config/settings.py` | M | Register images, storage/validation settings, and upload throttle. |
| `server/config/urls.py` | M | Mount image routes under `/api/v1/`. |
| `server/postgres/grant-local-app-privileges.sql` | M | Runtime role access to image/job tables. |
| `server/requirements.txt` | M | Add Pillow 13.0.0, pillow-heif 1.9.0, and boto3 1.44.11. |
| `server/requirements.lock` | M | Pin those dependencies and newly required transitive packages. |
| `mobile/package.json` | M | Add Expo-compatible image-manipulator `~58.0.16`. |
| `mobile/package-lock.json` | M | Lock the dependency. |
| `mobile/jest.config.cjs` | M | Ignore generated `artifacts/` during module discovery. |
| `mobile/tsconfig.json` | M | Exclude generated artifacts and node_modules from compilation roots. |
| `docs/image-uploads.md` | A | Upload behavior, setup, limitations, and future presigned design. |
| `docs/README.md` | M | Link the feature and correct the implementation boundary. |
| `docs/meal-logging/README.md` | M | Distinguish account uploads from deferred meal attachment/recognition. |
| `docs/meal-logging/client.md` | M | Describe the explicit upload action. |
| `docs/meal-logging/operations.md` | M | Describe independent storage/jobs and deletion boundary. |
| `server/README.md` | M | Correct the upload implementation boundary and link setup. |
| `docs/handover/image-upload.md` | A, this handover | QA specification, reproduction instructions, and fresh check results. |

### QA follow-up: test changes

| Path | Change | Purpose |
| --- | --- | --- |
| `server/tests/test_images.py` | M | Assert generated keys/digests/headers, distrust supplied status/MIME, guard storage access, and preserve status on replay. |
| `server/tests/test_image_validation.py` | A | Exact byte/pixel boundaries, bounded reads, decompression warnings/errors, and multipart byte aggregation. |
| `server/tests/test_image_storage.py` | A | Mocked S3 request parameters, private cache metadata, missing bucket, and retryable error mapping. |
| `server/tests/test_meal_flows.py` | M | Strict expected-failure regression for the clarified meal-photo lifecycle. |
| `mobile/features/images/api/imageApi.test.ts` | M | Auth/progress/HTTP/metadata/refresh-cancellation cases and timeout assertions. |
| `mobile/features/images/api/imageBody.test.ts` | A | Native URI part and browser Blob body construction, plus unavailable browser input. |
| `mobile/features/images/services/prepareImage.test.ts` | M | Accurate mocked output dimensions, 2048px equality, decode/encode failures, and native-reference release. |
| `mobile/features/images/hooks/useImageUpload.test.tsx` | M | Deterministic timer cleanup and preparation-failure/manual-retry coverage. |
| `mobile/features/images/ImageUpload.test.tsx` | M | Auth gating, preparing/disabled state, error guidance, and photo/account/sign-out cleanup. |
| `mobile/features/meals/api/mealPhotos.test.ts` | M | Camera/gallery selection options and unusable picker metadata. |
| `mobile/features/meals/components/PhotoMeal.test.tsx` | M | Denied/blocked camera messages and Settings action. |

## 3. Behavior spec

### API contract

Routes have **no trailing slash**. All three use JWT bearer authentication and
`IsAuthenticated`. Ownership is the authenticated Django user's `AccountProfile`,
referenced by its `public_id`; client `owner`, dimensions, and size are not used
to set model fields. The storage key, owner, digest, and retry ID are not exposed.

| Endpoint | Inputs | Success output |
| --- | --- | --- |
| `POST /api/v1/images` | `multipart/form-data`, file field `file`, required UUID `Idempotency-Key`, bearer token. | 201 JSON with `id`, `content_type`, `size`, `width`, `height`, `status`, `created_at`; `Location: /api/v1/images/{id}` and `Cache-Control: private, no-store`. Replays also return 201. |
| `GET /api/v1/images/{id}` | UUID path and bearer token. | 200 with the same seven metadata fields and `Cache-Control: private, no-store`. |
| `GET /api/v1/images/{id}/content` | UUID path and bearer token. | 200 with original accepted bytes; detected `Content-Type`, stored `Content-Length`, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, and `Content-Disposition: attachment; filename="image"`. |

For image-view exceptions handled by DRF, errors have
`{"error":{"code":"...","message":"...","details":{...}}}`. Malformed UUID
paths never reach the image views; the response format for those routing errors
is **not verified**. No list, update, delete, presign, or analysis endpoint exists.

| Condition | Status / code | Scope |
| --- | --- | --- |
| Missing/invalid authentication | 401 / `AUTHENTICATION_REQUIRED` | All endpoints. |
| Valid UUID is missing or belongs to another owner | 404 / `NOT_FOUND` | Metadata and content; both query by owner and use RLS. |
| Missing/invalid UUID retry header; missing/empty file; unsupported, corrupt, multiframe, or excessive-pixel image | 422 / `VALIDATION_ERROR` | POST. Header validation precedes parsing/decoding; detailed validation is under `error.details`. |
| Numeric Content-Length exceeds 10,551,296 bytes by default | 413 / `IMAGE_TOO_LARGE` | POST early guard: `IMAGE_MAX_BYTES + 65,536`. Multipart overhead is included. |
| Multipart file bytes exceed the configured limit | 413 / `IMAGE_TOO_LARGE` | POST streaming handler counts file bytes across the request. |
| Independent validator reads zero bytes or more than the configured limit | 422 / `VALIDATION_ERROR` | POST validation defense; empty files may already fail DRF FileField validation. |
| Existing owner/retry ID with a different valid file digest | 409 / `IDEMPOTENCY_MISMATCH` | POST; validation still happens before replay lookup. |
| Missing bucket setting; S3 put/get/delete raises a caught boto error | 503 / `IMAGE_STORAGE_UNAVAILABLE` | Storage adapter. A get failure, including a missing object behind an existing row, maps to 503. Cleanup failure is logged and does not replace the original result/error. |
| Upload rate exceeds 20/minute per authenticated user, per process | 429 / `REQUEST_FAILED` | POST DRF scoped throttle; not a distributed quota. **Not directly tested.** |
| Malformed multipart / unsupported request media type | 400 / `BAD_REQUEST`, or 415 / `REQUEST_FAILED` | DRF parser behavior. **Not directly tested.** |

### Validation, persistence, and permissions

- Default `IMAGE_MAX_BYTES` is **10,485,760 bytes (10 MiB)**; equality is allowed.
  The validator reads at most limit + 1 bytes instead of trusting declared file size.
- Accepted Pillow formats are exactly `JPEG`, `PNG`, `WEBP`, and `HEIF`, mapped to
  `image/jpeg`, `image/png`, `image/webp`, and `image/heic`. Filename extension and
  supplied MIME type do not select the format. GIF/SVG/AVIF are not allowed.
- Default `IMAGE_MAX_PIXELS` is **25,000,000**; reject width × height greater than
  that. The server does **not** enforce a 2048px edge or resize/re-encode files.
- Require one frame, run `verify()`, reopen and fully `load()` the image, and treat
  Pillow decompression-bomb warnings/errors as validation failures. HEIF thumbnails
  are disabled in plugin registration. Positive dimensions/size are DB constraints.
- Metadata width/height follow `ImageOps.exif_transpose`; stored bytes and byte
  length are the original upload, including any EXIF. SHA-256 is over those bytes.
- Storage keys are `images/{owner.public_id}/{fresh UUID}`. S3 requests set no public
  ACL. Bucket privacy depends on deployment policy; the adapter does not audit it.
- File transfer to storage occurs outside a DB transaction. A short owner-scoped
  transaction locks the profile, checks replay again, inserts the image, and inserts
  its one-to-one job. Concurrent same-ID retries return one image and clean up the
  extra object. A record/job failure triggers deletion of the attempted object.
- Image and job tables both enable and force RLS. `veriwell.user_id` is set locally
  within transactions. Jobs are visible only when their image is visible. Raw
  unscoped reads return no rows under the tested non-bypass role.

### Image.status

New successful upload → `uploaded`. A rejected upload creates no Image or job;
it does **not** create a `failed` image. Retry returns the existing row without
changing its status. Allowed stored values are `uploaded`, `processing`, `analyzed`,
and `failed`, but there is no implemented transition to the latter three and no
DB constraint enforcing transition order. Upload never invokes `analyze()`.

### Mobile flows

Native flow behavior reuses unchanged files under `mobile/features/meals/api/`
and `hooks/useMealPhoto.ts`. These flows return hook state/results, not HTTP codes.

| Flow / input | Observable output and rules |
| --- | --- |
| Open `/meals/add`; enter a meal name of 1–100 trimmed characters; tap **Add a photo** | Opens the existing photo step. A blank name keeps the name validation error. |
| **Take photo**, native | Check camera permission; request only when not granted and `canAskAgain`. Denial returns `denied` or `blocked`; the camera is not launched. Blocked UI offers **Open settings**. |
| **Choose from gallery** | Launch single-selection system picker for images; no broad library permission request is made by this code. |
| Picker success | Require URI and positive picker dimensions; retain a native app-owned cache copy and preview it. Picker options set `exif: false`, `base64: false`. No upload happens merely by choosing a file. |
| Picker cancellation/denial/failure | Cancellation preserves the previous photo. Denial/blocked/error displays guidance; replacement is only committed on success. An interrupted native pending picker result is consumed and reported, not silently attached after restart. |
| **Upload photo**, authenticated real mode | Requires API URL, auth status `authenticated`, and profile. Decode with maxWidth/maxHeight **2048**; if the decoded longest edge is still larger, resize it to **2048**, preserving aspect ratio. No upscaling is requested. Save as JPEG at **0.85** compression; release manipulator image/context references. |
| Transfer | Native FormData references the prepared file; browser FormData fetches its URI into a Blob. Send `file` named `image.jpg` to POST with bearer token and generated UUID retry header. Transport supplies the multipart boundary. No explicit mobile byte-limit check exists. |
| Progress | **Preparing photo…**, then **Uploading photo: N%** using floor(fraction × 100). Only length-computable events update the clamped 0–1 fraction. At fraction 1 show **Validating and saving photo…**; success requires a successful, schema-valid response. |
| Request fails | Display **Retry upload** and an error. HTTP 413/422 uses the default 10 MiB/valid-format hint; all other failures use the generic connection/retry message. There is no automatic network retry (`retry: false`). |
| **Retry upload** | While the same controls remain mounted, reuse the prepared file and retry UUID; reset displayed progress. Duplicate submissions are blocked by a ref and the pending button state. Success removes the upload/retry button. |
| Authentication expires | On a 401, try the supplied refresh function once; if it returns a token, replay the same body/UUID. Otherwise fail authentication. Default XHR timeout is **120,000 ms per transfer attempt**, excluding token lookup, preparation, body creation, and refresh time. |
| Remove/replace photo, leave photo step, or lose auth | Keyed controls unmount; abort active XHR and best-effort delete prepared cache files/revoke Blob URLs. A prepared file arriving after unmount is discarded. There is no explicit Cancel upload button. |
| **Continue to ingredients** | Opens manual food search independently of upload success; it is not disabled while an upload is pending. Leaving the step unmounts controls and aborts their request. |
| Mock mode | Upload controls are absent. Existing local preview and labelled fixed-sample demo analysis remain. Demo analysis does not exercise this image API or change Image.status. |

The upload response/id exists only in the controls' mutation state. There is no
uploaded-image history/detail screen, meal link, or app-restart recovery. Reopening
the photo step remounts controls with a new retry UUID, even for the same local photo.

## 4. Edge cases I handled or deliberately did not handle

| Case | Current handling / verification boundary |
| --- | --- |
| Camera permission denied/permanently blocked | Existing picker tests assert no launch and denied/blocked results; UI offers settings when blocked. **No physical permission dialog tested.** |
| Library access denied | Uses the system picker; thrown errors become generic picker `error`. No dedicated library-denied state exists. |
| Upload failure/retry | Same mounted controls retain bytes/ID; tested with fake XHR/API, including timeout and one auth refresh. No background/resumable transfer or restart recovery. |
| Response lost after server success | Same-ID retry returns 201 for the existing image; tested, including concurrent requests. Unmount loses the ID, so later remount can create another image. |
| Corrupt files | Garbage, SVG, truncated JPEG, and GIF rejected with 422 in tests; no stored image/job. |
| Wrong extension/MIME vs real content | Tests name supported files `untrusted.txt` and mark `text/plain`; server accepts and derives actual type/size/dimensions. Client-supplied owner/width/size do not override metadata. |
| Oversized file | Multipart-byte guard tested with a lowered limit; exact configured equality is tested. The actual 10 MiB production boundary and raw chunked HTTP were **not separately exercised**. |
| Excessive dimensions/animation | Pixel equality/one-pixel-over, animated PNG rejection, and Pillow bomb warning/error paths tested. Bomb tests lower Pillow's threshold; no huge-header stress fixture. |
| HEIC | Backend tests generate a HEIF file with Pillow/pillow-heif and accept it as `image/heic`. Real iPhone HEIC variants and native/browser decoding are **not verified**. |
| Missing auth | POST and both GETs tested as 401. |
| Another user's image | Both GETs tested as 404; content access cannot be requested by storage key. Same retry UUID for two owners creates separate images. |
| Save/job failure | Storage failure yields 503 and no DB records; job insertion failure rolls back and deletes the fake object. Process death and cleanup failure are not covered by those tests. |
| Meal attachment/retrieval/deletion | Clarified acceptance criterion is not implemented. The strict expected-failure test observes attachment rejection; later lifecycle assertions remain blocked. |

## 5. Known gaps, shortcuts, and risks

- **Finding against the clarified acceptance criterion:** meal-image association,
  retrieval through a meal, and erasure on meal deletion are missing. Meal writes
  reject nonempty `image_ids`. Existing meal deletion does not erase these independent
  uploaded images. The lifecycle regression is expected to fail; it is not passing
  acceptance coverage and does not implement cleanup.
- **Other incomplete functionality:** no analysis worker/provider/results model,
  no image list/delete endpoint or UI, no account/object erasure workflow, no orphan
  reconciliation, no retention scheduler, and no storage quotas. Removing a preview
  does not delete a stored image.
- **State lifetime:** retry ID and success state are in memory for one mounted
  controls instance. Navigation, app death, or account change ends that lifetime.
  A cancelled request may already have committed on the server; cancellation is
  not a rollback. No persisted deduplication key survives remount.
- **Hook assumption:** `useImageUpload` does not reset on changed photo/account
  arguments. Current UI remounts it using `${accountId}:${photo.uri}`; another
  caller must preserve that lifecycle or risk reusing the old prepared file/ID.
  Same-account token refresh does not itself change that key.
- **Mobile tests mock the important native boundaries:** they do not prove actual
  encoding dimensions, JPEG quality/EXIF removal, browser FormData/XHR compatibility,
  camera behavior, HEIC decode, accessibility announcements, or cache cleanup on
  a real OS. Manipulation tests now assert size-appropriate mocked outputs and
  native-reference release, but do not establish real codec/no-upscale output.
- **Server originals retain metadata:** EXIF orientation affects DB dimensions,
  but raw bytes are not stripped, normalized, or re-encoded. No malware scanner or
  content moderation exists. Storage read is proxied through Django, with no range
  download or signed-read API in this feature.
- **Upload isolation is not ingress protection:** Django/ASGI may spool request
  bodies before the multipart handler runs. No reverse proxy/body-size limit,
  global upload concurrency limit, or distributed throttle is supplied. The
  byte counter aggregates file parts; there is no explicit exactly-one-file or
  unknown-field rejection. Behavior with duplicate `file` parts is **not tested**.
- **Storage/DB atomicity:** process death after S3 write and before DB commit can
  leave an orphan. Cleanup catches only `StorageUnavailable`. SDK client-construction
  failures outside the adapter's put/get/delete catches may surface as 500;
  missing credentials/invalid endpoint initialization are **not tested**.
- **Local setup constraints:** MinIO uses local root credentials and builds source
  release `RELEASE.2025-10-15T17-29-55Z` with Go 1.26 in a Debian image; source is
  pinned, base tags are not digest-pinned. This is local tooling, not a hardened
  production deployment. The init command only checks/creates the bucket; it does
  not audit public policy, encryption, or retention on an existing bucket.
- **DEBUG coupling:** the Compose web startup invokes `initialize_image_storage`,
  which raises when DEBUG is false. A production command must omit this step and
  use an already provisioned bucket. No production deployment was verified.
- **Config coupling:** Compose forwards `IMAGE_MAX_BYTES` but not `IMAGE_MAX_PIXELS`.
  The latter needs an explicit container environment override. The mobile 10 MiB
  message does not change when server limits change. API runtime IAM role support
  comes from boto3's credential chain; Compose injects local static credentials.
- **Contract mismatch:** unused meal-contract upload schemas specify other formats
  and statuses; they do not describe this API. Meal writes still reject nonempty
  image/review arrays. Do not use those schemas to test this feature.
- **Schema tooling:** strict whole-API schema generation has failed on unchanged
  `translations.views.KeyUsageView` and `ReleaseManifestView` lacking serializers.
  The initial handover's schema result is retained below; this QA follow-up did
  not rerun schema generation. Image-only schema validation and one
  real MinIO/PostgreSQL upload/read/replay/isolation smoke test passed during the
  implementation session; neither is a committed automated test.

## 6. Existing tests

| Test file(s) | Coverage | Boundary / omission |
| --- | --- | --- |
| `server/tests/test_images.py` | 33 cases: original upload coverage plus keys/digests/response headers, supplied-status distrust, independent filename/MIME checks, no storage access for unauthorized/missing reads, replay of processing/analyzed/failed rows, and invalid DB status rejection. | Real PostgreSQL/migrations/JWT, but in-memory fake object storage; constructing a real SDK client fails the tests. Manual status changes test replay, not worker transitions. |
| `server/tests/test_image_validation.py` | 6 cases: bounded reads despite claimed size; exact bytes/pixels and one pixel over; bomb warning/error; multipart accounting without Content-Length. | Pillow is real, but bomb thresholds are lowered and the handler is invoked directly; no raw HTTP chunked-request test. |
| `server/tests/test_image_storage.py` | 8 cases: same key/bytes/private metadata, SDK configuration, put/get/delete client/transport errors, missing bucket. | boto3 client is mocked; no live storage or public-bucket-policy test. |
| `server/tests/test_meal_flows.py::test_meal_images_are_retrieved_with_their_meal_and_erased_when_it_is_deleted` | 1 strict expected failure documenting the clarified attachment/retrieval/deletion contract. | Stops on the known 422 attachment rejection. Retrieval/erasure/unrelated-image assertions are prospective and not reached. |
| `server/tests/test_migrations.py` | Empty-database migration, forced RLS on images/jobs, and execution of runtime grants with the rest of the schema. | Does not run an analysis worker or production role configuration. |
| `mobile/features/images/api/imageApi.test.ts` | 21 cases: original transport coverage plus progress bounds, missing/failed auth, HTTP error codes, malformed metadata, and cancellation during refresh. | Fake XHR and mocked imageBody; no real upload transport. |
| `mobile/features/images/api/imageBody.test.ts` | 3 cases: native URI part, browser Blob part, unavailable browser source. | Global FormData/fetch mocked; verifies adapter arguments rather than real platform transport. |
| `mobile/features/images/services/prepareImage.test.ts` | 6 cases: landscape/portrait/small/equal-edge output, decode/encode failures, reference cleanup. | Manipulator mocked. |
| `mobile/features/images/hooks/useImageUpload.test.tsx` | 4 cases: stable retry/duplicate guard; preparation retry; abort/cleanup; discard late preparation. | Preparation/upload mocked; timer scheduling is explicit. |
| `mobile/features/images/ImageUpload.test.tsx` | 11 cases: progress/validation/retry, preparation state, HTTP-specific guidance, auth gating, photo/account/sign-out remount cleanup. | Auth/API/preparation mocked; no full device/auth/storage flow. |
| `mobile/features/meals/api/mealPhotos.test.ts`, `api/mealPhotoFiles.test.ts`, `hooks/useMealPhoto.test.tsx`, `components/PhotoMeal.test.tsx` | Picker permission/cancel/interruption/cache lifecycle, selection options, invalid picker metadata, denied/blocked Settings UI, and existing photo/demo flows. | Mock OS modules; no device camera/gallery. |

Commands from repository root unless prefixed with `cd mobile`:

```bash
make test-backend PYTEST_ARGS=-q
make test-backend PYTEST_ARGS='tests/test_images.py -q'
cd mobile
npm ci
npm test
npx jest --runInBand features/images
npx tsc --noEmit
npm run lint
```

Use Node 26, matching `.node-version`. Backend tests use Python 3.13/PostgreSQL 17
via Compose, the isolated `veriwell-tests` project and `.env.test.example`.
Tests reject SQLite, superuser/BYPASSRLS roles, and disabled migrations. `npm test`
includes locale checks, script tests, design-system tests, unit tests, and screen
integration tests; it does not include `test:contract` or device E2E. Existing four
native-preset skips are two web-only trend cases and two disabled glucose edit cases.

## 7. How to run and manually exercise it

These are commands prepared from the repository setup, **not a claim that this
manual sequence was executed in this handover session**. Use only synthetic local
accounts. Requirements: Docker/Compose, Node 26/npm, host Python 3, and curl.
No Fineli import or meal seed is needed to pick/upload a photo.

### Backend setup, migrations, and run

From repository root, in one shell:

```bash
qa_compose() {
  docker compose --project-name veriwell-image-qa --env-file .env.example "$@"
}
qa_compose up -d --build
# Idempotent role bootstrap, also needed for pre-existing volumes:
qa_compose exec -T db psql -v ON_ERROR_STOP=1 -U veriwell -d veriwell \
  < server/postgres/init/01-local-roles.sql
qa_compose exec -e DATABASE_USER=veriwell -e DATABASE_PASSWORD=veriwell-local-only \
  web python manage.py migrate
qa_compose exec -T db psql -v ON_ERROR_STOP=1 -U veriwell -d veriwell \
  < server/postgres/grant-local-app-privileges.sql
qa_compose exec web python manage.py showmigrations images
curl --fail --retry 10 --retry-connrefused --retry-delay 1 http://127.0.0.1:8000/health/ready
```

Port 8000 must be available. Compose binds the API to host loopback, keeps database
and storage off host ports, and preserves both volumes. `.env.example` supplies
DEBUG=true and disposable database credentials; do not substitute production
credentials. Bootstrap/migration commands above are for those exact local defaults.

| Variable | Code/default behavior |
| --- | --- |
| `DJANGO_DEBUG` | Local Compose true; required for automatic bucket bootstrap. |
| `IMAGE_STORAGE_BUCKET` | Required in plain Django; Compose default `veriwell-images`. |
| `IMAGE_STORAGE_ENDPOINT_URL` | Plain Django empty uses AWS endpoint resolution; Compose `http://storage:9000`. |
| `IMAGE_STORAGE_REGION` | `eu-north-1`. |
| `IMAGE_MAX_BYTES` | `10485760`; forwarded by Compose. |
| `IMAGE_MAX_PIXELS` | `25000000`; not forwarded from host by current Compose. |
| `IMAGE_STORAGE_ACCESS_KEY_ID` / `IMAGE_STORAGE_SECRET_ACCESS_KEY` | Compose defaults `veriwell-local` / `veriwell-local-storage-only`; mapped to MinIO root and `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` in web. Local-only. |
| `DJANGO_ALLOWED_HOSTS` | Example permits localhost, 127.0.0.1, web; must include any actual LAN host. |
| `CORS_ALLOWED_ORIGINS` | Example permits `http://localhost:8081` and `http://127.0.0.1:8081` for browser requests. |
| `EXPO_PUBLIC_API_BASE_URL` | Required for real app mode; examples below override local Expo env files. |
| `EXPO_PUBLIC_USE_MOCKS` | Set `false` to exercise this API. |

### App

In another terminal:

```bash
cd mobile
npm ci
# Browser:
EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:8000 EXPO_PUBLIC_USE_MOCKS=false npm run web
# Android emulator, with Android SDK/JDK/emulator configured:
EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:8000 EXPO_PUBLIC_USE_MOCKS=false npm run android
# iOS simulator, on macOS with Xcode configured:
EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:8000 EXPO_PUBLIC_USE_MOCKS=false npm run ios
```

Native clients need a rebuild to include the added native module. Physical phones
cannot reach the host's loopback binding; use the LAN override procedure in
`mobile/README.md` and an allowed/reachable LAN URL. **Device, simulator, and browser
manual runs were not performed in this session.** Existing API calls can fall back
to English without registered remote translation manifests; upload does not require
a translation manifest.

Register/sign in, open `/meals/add`, enter a meal name, choose **Add a photo**, then
**Take photo** or **Choose from gallery**. Verify no transfer on selection alone;
tap **Upload photo**, watch preparing/progress/validation/success, then test failure
and **Retry upload**. Test both camera denial and blocked/settings recovery on each
native platform. Test navigating away mid-transfer and returning: a new controls
instance is allowed to upload again; saving a meal does not attach the image.

### Synthetic account and fixture for curl

Continue in the repository-root shell containing `qa_compose`:

```bash
QA_API=http://127.0.0.1:8000
QA_FIXTURES=$(mktemp -d)
QA_EMAIL="image-qa-$(python3 -c 'import uuid; print(uuid.uuid4().hex)')@example.test"
QA_CREDENTIALS=$(python3 -c 'import json,sys; print(json.dumps({"email":sys.argv[1],"password":"Local-image-QA-only-passphrase-724!","displayName":"Image QA"}))' "$QA_EMAIL")
curl --fail-with-body -sS -H 'Content-Type: application/json' \
  --data "$QA_CREDENTIALS" "$QA_API/api/v1/auth/register/"
QA_ACCESS=$(curl --fail-with-body -sS -H 'Content-Type: application/json' \
  --data "$QA_CREDENTIALS" "$QA_API/api/v1/auth/token/" \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["access"])')
qa_compose exec -T web python - <<'PY' > "$QA_FIXTURES/photo.jpg"
import sys
from PIL import Image
Image.new('RGB', (3200, 2400), 'green').save(sys.stdout.buffer, format='JPEG')
PY
QA_UPLOAD_ID=$(python3 -c 'import uuid; print(uuid.uuid4())')
```

Registration uses a unique synthetic email because duplicate registration is
rejected. Access tokens last five minutes: rerun token acquisition if needed.

### Each image endpoint

```bash
# POST: expect 201; raw API keeps this fixture at 3200×2400 (within 25M pixels).
curl -sS -D "$QA_FIXTURES/upload.headers" -o "$QA_FIXTURES/image.json" \
  -w 'HTTP %{http_code}\n' -H "Authorization: Bearer $QA_ACCESS" \
  -H "Idempotency-Key: $QA_UPLOAD_ID" \
  -F "file=@$QA_FIXTURES/photo.jpg;type=image/jpeg" "$QA_API/api/v1/images"
cat "$QA_FIXTURES/image.json"
QA_IMAGE_ID=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["id"])' "$QA_FIXTURES/image.json")

# GET metadata: expect 200 and the same id/type/size/dimensions/status.
curl -i -H "Authorization: Bearer $QA_ACCESS" "$QA_API/api/v1/images/$QA_IMAGE_ID"

# GET content: expect 200; compare original bytes.
curl --fail-with-body -sS -D "$QA_FIXTURES/content.headers" \
  -H "Authorization: Bearer $QA_ACCESS" \
  "$QA_API/api/v1/images/$QA_IMAGE_ID/content" -o "$QA_FIXTURES/download.jpg"
cmp "$QA_FIXTURES/photo.jpg" "$QA_FIXTURES/download.jpg"

# Same valid bytes and ID: expect 201 and the SAME image id, even with wrong name/MIME.
curl -i -H "Authorization: Bearer $QA_ACCESS" -H "Idempotency-Key: $QA_UPLOAD_ID" \
  -F "file=@$QA_FIXTURES/photo.jpg;type=text/plain;filename=wrong.txt" "$QA_API/api/v1/images"

# Different valid bytes and same ID: expect 409.
qa_compose exec -T web python - <<'PY' > "$QA_FIXTURES/other.png"
import sys
from PIL import Image
Image.new('RGB', (32, 24), 'blue').save(sys.stdout.buffer, format='PNG')
PY
curl -i -H "Authorization: Bearer $QA_ACCESS" -H "Idempotency-Key: $QA_UPLOAD_ID" \
  -F "file=@$QA_FIXTURES/other.png" "$QA_API/api/v1/images"

# No auth: expect 401 for each endpoint.
curl -i -H "Idempotency-Key: $QA_UPLOAD_ID" -F "file=@$QA_FIXTURES/photo.jpg" "$QA_API/api/v1/images"
curl -i "$QA_API/api/v1/images/$QA_IMAGE_ID"
curl -i "$QA_API/api/v1/images/$QA_IMAGE_ID/content"
```

To test foreign ownership, acquire a second account's token:

```bash
QA_OTHER_CREDENTIALS=$(python3 -c 'import json,sys; d=json.loads(sys.argv[1]); d["email"]="other-"+d["email"]; print(json.dumps(d))' "$QA_CREDENTIALS")
curl --fail-with-body -sS -H 'Content-Type: application/json' \
  --data "$QA_OTHER_CREDENTIALS" "$QA_API/api/v1/auth/register/"
QA_OTHER_ACCESS=$(curl --fail-with-body -sS -H 'Content-Type: application/json' \
  --data "$QA_OTHER_CREDENTIALS" "$QA_API/api/v1/auth/token/" \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["access"])')
# Both must return 404:
curl -i -H "Authorization: Bearer $QA_OTHER_ACCESS" "$QA_API/api/v1/images/$QA_IMAGE_ID"
curl -i -H "Authorization: Bearer $QA_OTHER_ACCESS" "$QA_API/api/v1/images/$QA_IMAGE_ID/content"
```

Stop the manual stack with `qa_compose down` when finished; this preserves volumes
and therefore the synthetic accounts/images. There is no image-deletion API.

## 8. Extension points

- `server/images/analysis.py`: `ImageAnalyzer` is a Protocol with
  `analyze(image: Image) -> AnalysisResult`; the frozen result holds `backend: str`
  and `payload: dict[str, object]`. The module-level function currently raises
  `NotImplementedError`. No registry or concrete backend is wired up.
- `AnalysisJob` is a durable one-to-one row inserted in the image transaction,
  with only `image` and `created_at`. No claim state, attempts, locks, completion
  behavior, worker role, or worker implementation exists.
- `Image.status` exposes the four allowed strings to API/mobile schemas. Future
  processing can use them, but transition/permission/retry rules and separately
  persisted results still need implementation. RLS means a future worker needs
  deliberate owner context/role setup; unscoped jobs are invisible.
- Upload tests currently expect `uploaded` immediately after acceptance and one
  job, and one test explicitly expects the default analysis function to raise.
  When analysis is implemented, revise that stub assertion intentionally; do not
  make upload synchronously depend on an LLM/ML provider. Preserve ownership,
  idempotency, metadata, and storage validation assertions.
- `ImageStorage` separates object I/O from upload orchestration. Future direct
  uploads need an additional grant/session/quarantine/finalization flow, not an
  assumption that this POST already supports presigning. See
  `docs/image-uploads.md` for the scale decision and migration considerations.

### Initial handover verification (before QA test additions)

Run on **2026-11-25**, Node **26.11.1**, against the audited application commit.
At that time, the only new repository content was this Markdown handover. These
historical counts are retained separately from the QA follow-up results below.

| Command / stage | Result | Counts / diagnostics |
| --- | --- | --- |
| `make test-backend PYTEST_ARGS=-q` | PASS, exit 0 | **184 passed, 0 failed, 0 skipped**, 83.64 s. One Sentry `send_default_pii` deprecation warning. Real PostgreSQL migrations/RLS; image object storage remains mocked by the tests. |
| `cd mobile && npm test` | PASS, exit 0 | All five script stages completed; details below. |
| `npm run check:i18n` (inside npm test) | PASS | en/fi/sv/de each reported **0 errors, 0 warnings** in catalog comparison; key-usage checking printed existing retained-unused-key notices. |
| `npm run test:scripts` (inside npm test) | PASS | **18 passed, 0 failed, 0 skipped**. |
| `npm run test:design-system` (inside npm test) | PASS | **33 passed, 0 failed, 0 skipped**. |
| `npm run test:jest` (inside npm test) | PASS | **732 passed, 0 failed, 4 skipped**; **109 passed suites, 0 failed suites, 2 skipped suites**; 87.994 s. Includes all 15 image-feature tests. |
| `npm run test:integration` (inside npm test) | PASS | **10 passed, 0 failed, 0 skipped**, 3 passed suites; 16.863 s. These existing flows do not exercise live image storage. |
| `cd mobile && npx tsc --noEmit` | PASS, exit 0 | **0 TypeScript errors**; no compiler output. |
| `cd mobile && npm run lint` | PASS, exit 0 | **0 errors/warnings** reported. |
| Backend `ruff check .` and `ruff format --check .` | PASS, exit 0 | All lint checks passed; **136 files already formatted**. |
| Backend `python manage.py makemigrations --check --dry-run` | PASS, exit 0 | **No changes detected**. |
| Backend `python manage.py spectacular --file /tmp/image-upload-schema.yaml --validate --fail-on-warn` | FAIL, exit 1 | **8 error occurrences, 2 unique errors, 0 warnings**: existing `KeyUsageView` and `ReleaseManifestView` serializers cannot be inferred. No application fix was made in this documentation task. |
| Handover inventory and Bash syntax checks | PASS | All **57 implementation paths** plus this handover are listed; **7 Bash blocks** passed `bash -n`. Syntax checking does not execute the manual setup/curl commands. |

The backend tooling/schema commands used the same isolated Compose invocation:

```bash
docker compose --project-name veriwell-tests --env-file .env.test.example \
  -f compose.yaml -f compose.test.yaml run --rm --no-deps web COMMAND
```

No physical-device/simulator/browser upload, native build, device E2E, contract
capture suite, real AWS/R2 deployment, load test, or production ingress test was
run for this handover. The historical MinIO smoke result in section 5 is not
included in these fresh test counts. Full logs were captured under
`/tmp/veriwell-image-upload-{backend-tests,mobile-tests,typecheck,backend-checks,mobile-lint,schema}.log`
on the author's machine; those files are not repository artifacts.

### QA follow-up verification and findings

Rerun on **2026-11-25**, Node **26.11.1**, after the tests listed in the QA
follow-up inventory were added. Application source and migrations were unchanged.

| Command / stage | Result | Counts / findings |
| --- | --- | --- |
| `make test-backend PYTEST_ARGS=-q` | PASS with a documented acceptance gap, exit 0 | **208 passed, 0 failed, 0 skipped, 1 xfailed**, 94.34 s; one existing Sentry deprecation warning. The xfail is the missing meal-photo lifecycle, not successful acceptance coverage. |
| `cd mobile && npm test` | PASS, exit 0 | Locale checks and all four test stages completed. |
| Script tests / design-system tests | PASS | **18 / 33 passed**, respectively; **0 failed, 0 skipped** in each stage. |
| Mobile unit tests | PASS | **768 passed, 0 failed, 4 existing skips**; 110 passed suites and 2 skipped suites, 91.504 s. Includes **45 image-feature cases**. |
| Mobile screen-flow tests | PASS | **10 passed, 0 failed, 0 skipped**, 3 suites, 17.048 s. No live image-storage flow is added by these tests. |
| `cd mobile && npx tsc --noEmit` | PASS, exit 0 | **0 errors**, no compiler output. |
| `cd mobile && npm run lint` | PASS, exit 0 | **0 errors/warnings** reported. |
| Backend `ruff check .` / `ruff format --check .` | PASS, exit 0 | All checks passed; **138 files already formatted**. |

**Finding:** independent uploads, validation, owner-only reads, and same-instance
retry behavior pass their automated coverage. **The clarified meal-photo lifecycle
does not pass acceptance:** the meal-create request with an uploaded image is
rejected with 422. Retrieval through the meal and deletion of its stored photo
remain unimplemented and unverified beyond that rejection.

The lifecycle regression is strict and accepts only its explicit known-gap
exception; it does not hide arbitrary setup or assertion failures. To inspect it:

```bash
make test-backend PYTEST_ARGS='tests/test_meal_flows.py::test_meal_images_are_retrieved_with_their_meal_and_erased_when_it_is_deleted -q -rxX'
```

No production fix, device run, live codec/transport test, or new real-storage test
was performed in this follow-up. Logs are local files under
`/tmp/veriwell-image-qa-followup-{backend,mobile,typecheck,backend-lint,mobile-lint}.log`.
