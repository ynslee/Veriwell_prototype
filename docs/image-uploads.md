# Image uploads

Decision: use authenticated multipart uploads through Django while the product has
no users and fast iteration is the priority. Keep object storage and analysis
behind separate interfaces so the transfer path can change later.

## Current behavior

The meal photo screen reuses the existing system camera/library picker and its
permission-denial/settings guidance. Upload is an explicit action in authenticated
mode. Mock mode continues to use local previews and labelled sample analysis.
After upload, saving the meal attaches its image IDs. Each image can belong to
only one owned meal; saved-meal details display that meal's photos. There is no
standalone gallery or collection endpoint.

Before upload, `expo-image-manipulator` reads the selected image, preserves aspect
ratio, limits its longest edge to 2048 pixels without upscaling, and produces JPEG
at quality 0.85. The original library file is never modified. Native temporary
prepared files are retained for retry and discarded when the upload controls leave
the screen. XHR supplies byte progress on iOS, Android and web. A completed transfer
is followed by a separate validating/saving indication until the API responds.
Retries are user initiated; a stable upload ID and prepared bytes survive failures
while the controls remain mounted. Navigating away, replacing the photo, or signing
out aborts the active transfer. An upload already accepted by the server can remain
saved even if the client cancels before receiving its response.
Successful upload IDs remain in the meal draft across photo-step navigation;
the controls do not upload those photos again. Continue to ingredients requires
the selected photo to finish uploading in real mode. Editing preserves existing
image IDs; reusing a meal clears them so photos are not shared between meals.

```mermaid
sequenceDiagram
    participant M as Mobile
    participant D as Django
    participant S as Private object storage
    participant P as PostgreSQL
    M->>M: Pick, resize, encode JPEG
    M->>D: POST multipart + bearer token + upload ID
    D->>D: Validate actual bytes and decode image
    D->>S: Store under generated private key
    D->>P: Transaction: image metadata + analysis job
    D-->>M: 201 image metadata
    M->>D: Save meal with image_ids
    D->>P: Bind images to owned meal + revision snapshot
    Note over P: Analysis worker/backend is not implemented
```

`ImageStorage` is the S3-compatible adapter. PostgreSQL stores metadata, the object
key, upload ID and SHA-256 digest, never image bytes. Pillow plus `pillow-heif`
validates JPEG, PNG, HEIC and WebP regardless of the filename or supplied MIME type.
Validation includes actual byte length, complete decoding, a 25-million-pixel
limit, decompression-bomb rejection and rejection of multiple frames. Dimensions
account for EXIF orientation. Raw accepted bytes are stored privately; arbitrary
API clients can upload originals containing EXIF metadata. Mobile sends a newly
encoded JPEG. The 2048px rule is a mobile optimization; the server independently
enforces its decoded-pixel limit for all clients.

Default byte limit: **10 MiB = 10,485,760 bytes**, configurable with
`IMAGE_MAX_BYTES`. `IMAGE_MAX_PIXELS` controls the decoded-pixel limit. The mobile
validation hint describes the default limit; update that translation if changing it.

No LLM/model is invoked by upload. Each accepted image atomically gets one durable
`AnalysisJob` row. This is the pending queue, not an in-process callback or a running
worker. `images/analysis.py` defines `ImageAnalyzer.analyze(image) -> AnalysisResult`
and an explicitly unimplemented default function. Images stay `uploaded`. A future
worker must claim jobs, move status through `processing` to `analyzed`/`failed`,
retry safely, and persist results separately. No results schema is fabricated now.
RLS on jobs currently follows image ownership; the future worker must establish
the appropriate owner context using a deliberately scoped worker role.
Meal deletion removes pending analysis-job rows and hides its images; future
workers must also check `deleted_at` before running analysis.

## API

All routes require bearer authentication. Missing/foreign image IDs return 404
to authenticated callers. Metadata and content responses use `private, no-store`.
Both application ownership filters and PostgreSQL forced RLS protect images/jobs.

| Request | Behavior |
| --- | --- |
| `POST /api/v1/images` | Multipart `file`; required UUID `Idempotency-Key`; returns 201 and `Location`. |
| `GET /api/v1/images/{id}` | Owner's metadata. |
| `GET /api/v1/images/{id}/content` | Owner's bytes, streamed through the API as an attachment. |
| `POST /api/v1/meals`, `PATCH /api/v1/meals/{id}` | Accept up to 10 unique, owned, live `image_ids`; another meal's image returns 409. |
| `GET /api/v1/meals`, `GET /api/v1/meals/{id}` | Return that meal revision's ordered image IDs. |
| `DELETE /api/v1/meals/{id}` | Erase current and historical image attachments; 204 after storage confirms deletion, or 503 with cleanup jobs retained on storage failure. |

Response: `id`, `content_type`, `size`, `width`, `height`, `status`, `created_at`.
The storage key is never exposed. There is no public bucket or unauthenticated
file URL. Each owner's upload ID is unique: identical-byte retries return the
same image and one job; a different payload with the same ID returns 409.
Replaying an upload ID whose image was deleted returns 409 `RESOURCE_DELETED`.
Concurrent finalizations serialize briefly per owner. Upload and erasure storage
I/O occur outside DB transactions; a failed record/job transaction triggers cleanup. Process
death between storage write and DB commit can still orphan an object; periodic
object/metadata reconciliation is needed before production growth.

Validation errors use the existing error envelope and 422; streamed byte limits
and oversized requests return 413, unavailable storage returns 503. Uploads have a
per-process 20/minute throttle; shared ingress quotas are needed when adding API
replicas. Missing storage configuration fails closed.

The multipart parser bounds actual file bytes, including without a Content-Length
header. A request-length check additionally allows 64 KiB of multipart overhead.
**Production ingress must enforce a matching total request-body limit**, including
chunked requests, and an upload timeout. Django's ASGI stack can spool the request
before multipart parsing; an application validator cannot replace that ingress
limit. Bound temporary disk, transfer concurrency and per-account storage usage.

The old `UploadRequest`, `UploadGrant` and `MealImage` definitions in the meal JSON
contract are unused future-design artifacts. They are not this API: they specify
JPEG/PNG only and different states. Current meal writes accept up to 10 image IDs
but still require empty analysis-review arrays. The generated mobile meal schema
shares that limit with the backend contract.

## Meal deletion and protected display

Image IDs are copied into immutable meal revisions. `Image.meal` binds the actual
object to one meal, with a composite owner/meal foreign key. Removing an ID from
an edited revision does not erase its historical attachment; deleting the meal
erases all its associated images, including those in older revisions.

The deletion transaction soft-deletes the meal, sets image `deleted_at`, removes
analysis jobs, and creates `ImageDeletionJob` rows. The transaction commits before
S3 deletion. Image metadata/content reads then return 404. Each confirmed S3 delete
sets `purged_at` and removes its cleanup job. Tombstone rows and revision IDs remain
in PostgreSQL; API clients cannot read the deleted image. Other meals' images are
untouched. First deletion requires the usual `If-Match`; repeats of an already
deleted meal are safe and retry pending cleanup without requiring a new ETag.

A storage failure returns 503 after access has already been revoked. Retry the
same meal DELETE, or use this operator command with the account's public UUID:

```bash
docker compose --env-file .env.example exec web \
  python manage.py purge_image_deletions --owner ACCOUNT_PUBLIC_UUID
```

The command retries pending erasures for that owner, not active images. No automatic
retry scheduler is configured. Unattached uploads abandoned before a meal save
still need future orphan reconciliation. S3 versioned buckets/object retention are
not handled specially; physical erasure of old object versions is not implemented.
The local MinIO setup does not enable versioning.

Mobile loads content through authenticated GETs with a single 401 refresh replay,
then displays a temporary native cache file or browser Blob URL. Copies are
released when the meal view closes or the request is cancelled; errors offer retry.
An app crash can leave OS cache files. Server deletion cannot recall copies already
downloaded by another client. Native/browser codec behavior remains a device QA item.

## Local setup and production configuration

`docker compose up --build` starts MinIO on the internal network with a persistent
`image_storage` volume, alongside Django and PostgreSQL. The development web
command creates the private bucket before starting Uvicorn. Storage has no host
port and no anonymous read policy. Compose defaults are development-only access
credentials; no credentials belong in source control.
The local storage image builds a pinned upstream MinIO source release because
the old community Docker Hub image is no longer available. The first build
downloads Go dependencies; subsequent builds use Docker's cache. This local-only
container is not a production storage recommendation.

Run the normal migrations and restricted-role grants as described in the
[backend setup](../server/README.md). New installations include the image tables;
existing installations must reapply `server/postgres/grant-local-app-privileges.sql`
after migration. `python manage.py initialize_image_storage` is a DEBUG-only local
bootstrap command. Production must provision its bucket outside the app and use
a production server command instead of the development Compose command.

Configuration:

| Setting | Purpose |
| --- | --- |
| `IMAGE_STORAGE_BUCKET` | Required private bucket name. |
| `IMAGE_STORAGE_ENDPOINT_URL` | S3-compatible endpoint; omit for AWS S3. |
| `IMAGE_STORAGE_REGION` | Region, default `eu-north-1`. |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | Standard boto3 credentials, or preferably an IAM runtime role. |
| `IMAGE_STORAGE_ACCESS_KEY_ID` / `IMAGE_STORAGE_SECRET_ACCESS_KEY` | Local Compose inputs, mapped into boto3 and MinIO credentials. |

Production must keep the bucket private and use a runtime identity limited to
reading/writing/deleting the application's object prefix, without bucket-creation
permissions. Configure encryption, retention and eventual erasure explicitly.
Account-row deletion alone does not erase stored objects. Content reads currently
pass through Django; private signed downloads are a separate future optimization.

Native permission handling differs from web: camera access can be denied or
permanently blocked on iOS/Android; the system library picker avoids broad library
permission requests. Web picker launch must remain tied to a user gesture. Web
HEIC decoding depends on browser support, while native platforms use their image
codecs; the API accepts valid HEIC independently. Rebuild native development clients
after adding the image-manipulator native module.

## Alternative when traffic grows: direct uploads

Planning scenario: **1.4 million daily users × 5 images = 7 million uploads/day**,
approximately **81 uploads/second** averaged globally, and 210 million uploads in
30 days. This is a multi-year target, not present demand. Five times average is
an illustrative headroom scenario, not a measured peak.

| Mean compressed image size | Incoming bytes/day | Average incoming bandwidth | At 5× average |
| --- | --- | --- | --- |
| 0.5 MB | 3.5 TB | 32 Mbps | 162 Mbps |
| 1 MB | 7 TB | 65 Mbps | 324 Mbps |
| 2 MB | 14 TB | 130 Mbps | 648 Mbps |

Decimal units; exclude retries, protocol overhead, reads and derived images.
At five seconds per upload, Little's law gives about 405 concurrent transfers at
average load, or 2,025 at 5×. Illustratively, 100 ms of CPU decoding per image
requires about 8 busy cores on average or 41 at 5×, before headroom. Benchmark
real formats and hardware; resizing alone does not predict compressed size.
Retention matters: at 1 MB each, 30 days adds 210 TB before derived files.

Multipart remains scalable with dedicated horizontally scaled upload instances,
but those instances own slow client connections, temporary storage, transfer
bandwidth and decoding. Keeping this traffic on the normal API fleet couples
upload spikes/failures to ordinary application requests. Moving upload handling
to a separate fleet reduces that coupling but adds infrastructure, weakening
the simplicity advantage.

Presigned uploads remove slow client transfers from the application fleet:

1. Authenticate and apply quotas in Django; create a separate upload session and
   a short-lived grant for a server-generated quarantine key.
2. Upload directly into private quarantine storage. Enforce a storage-side byte
   policy where supported; checksums and signed MIME headers do not validate content.
3. Completion or storage events durably enqueue validation. Treat notifications
   as duplicate/delayed and completion as retryable; never trust client success.
4. Workers read actual bytes, enforce limits, decode formats, and promote validated
   content to an immutable accepted object. Bind validation to an exact version
   or immutable copy: an unexpired upload URL must not overwrite accepted content.
5. Create/finalize the `Image`, then enqueue analysis separately. Keep pending,
   validating, rejected and expired upload states on upload sessions, separate
   from the four image-analysis statuses. Delete abandoned quarantine objects.

This adds mobile grant-expiry/finalization handling, workers, queue monitoring,
lifecycle policies and cleanup. It does **not** eliminate validation CPU or the
worker's storage reads. It does avoid managing user transfer connections on Django
and lets validation scale asynchronously with backpressure. Globally distributed
users still require a deliberate regional/storage/latency strategy; a presigned
URL alone is not a multi-region architecture.

Revisit the decision when measurements show upload-induced API latency, sustained
transfer concurrency, temporary-disk pressure, unacceptable proxy/compute cost, or
the need for independent upload scaling. Avoid a fixed user-count threshold.
Retain the image metadata/result interfaces while replacing the transfer API;
version mobile clients through the transition. Plan partitioning/retention for
image/job metadata at the same time.

References:

- [Django upload handling](https://docs.djangoproject.com/en/5.2/topics/http/file-uploads/).
- [AWS presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html): URLs can be reused until expiry and can overwrite their target key.
- [S3 request scaling](https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html): at least 3,500 write requests/second per partitioned prefix, with gradual scaling and retries.
- [S3 transfer costs](https://aws.amazon.com/s3/faqs/): same-region EC2/S3 transfer is free; direct upload is not automatically a bandwidth-bill reduction. Include load balancers, topology and request costs when comparing.
