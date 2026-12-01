# Observability

VeriWell uses OpenTelemetry (OTel) for traces, backend metrics, and backend logs.
Sentry captures errors and supported native crashes, with tracing disabled.
Both exporters are optional: empty endpoints and DSNs produce no network exports.
No account or device identifier is attached. `track()` is sampled diagnostic
telemetry, **not analytics**: do not use it for funnels, billing, or usage counts.

## Local setup

Use the repository's normal database setup/migration instructions first. Start the
optional observability container alongside the API:

```bash
docker compose -f compose.yaml -f compose.observability.yaml up --build -d
```

Grafana: <http://localhost:3000>, local credentials `admin` / `admin`. Open the
**App health** dashboard in the VeriWell folder, or Explore → Tempo / Loki / Prometheus. The
single `grafana/otel-lgtm:0.41.0` container includes the collector and storage;
it is a development/testing tool, not the production hosting plan. Data lives
in the `observability_data` volume. Do not remove volumes to restart services.
No Docker socket mount or log-file scraping is required.

If LGTM restarts with `Pyroscope exited before becoming ready`, enable its
otherwise-suppressed component logs and recreate only that service:

```bash
ENABLE_LOGS_PYROSCOPE=true docker compose -f compose.yaml -f compose.observability.yaml up -d --no-deps --force-recreate lgtm
docker compose -f compose.yaml -f compose.observability.yaml logs --tail=100 lgtm
```

Include the same additional overrides used at startup, such as
`-f .env.phone.compose.yaml`, in both commands. Recreation preserves the
`observability_data` volume. Use the detailed error to diagnose any remaining
failure. To return to quiet component logs, rerun the `up` command without
`ENABLE_LOGS_PYROSCOPE=true`; the setting defaults to `false`.

**App health** is the default landing page. Its summary cards cover the selected
time range; graphs show traffic and response/query times with readable legends
and millisecond units. API timing cards and graphs show the average alongside
p50 (median), p95, and p99. These percentiles estimate the time 50%, 95%, and 99%
of requests finished within; histogram bucket resolution and low traffic limit
their precision. The median is separate from the arithmetic average.
**Diagnostics** includes these timings per endpoint, breaks down database
operations and shows readable recent request summaries. Expand a request to
follow its trace. The environment filter applies throughout; the Diagnostics
endpoint filter applies to its endpoint table and request log. Request counts
are estimates from counter increases; empty charts require traffic or samples
and do not imply a healthy service. These pages are provisioned from
`observability/dashboards/` and refresh from those files automatically.

The Compose stack replaces LGTM's bundled example dashboard providers with the
VeriWell provider. This hides generic RED and JVM examples. VeriWell's backend is
Python/Django; the JVM example is supplied by the container image and does not
indicate a Java service in the app. Database timing remains an average because
the current database histogram buckets are too coarse for useful percentiles.

Backend JSON logs go to stdout and, when configured, OTLP. Django access/security
messages and exporter diagnostics remain sanitized on stdout; our request
completion log supplies the correlated OTLP request record. Exporter loggers
(`opentelemetry`, `urllib3`, `requests`, `httpx`, `httpcore`, `sentry_sdk`) never
enter the OTLP handler, preventing recursive export failures.

The observability Compose override enables OTLP at `http://lgtm:4318`. Plain
`compose.yaml` keeps it disabled unless configured. Without Docker, set backend
`OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318` and run the usual server.
Telemetry does not replace the app's existing required Django/DB configuration.

Copy `mobile/.env.example` to `.env.local` and configure the real API plus:

```dotenv
EXPO_PUBLIC_OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=http://10.0.2.2:4318/v1/traces
EXPO_PUBLIC_OTEL_TRACES_SAMPLE_RATE=1
```

Restart Metro after changing public environment variables. Expo embeds these
values in the bundle; deployed changes require a new bundle/build, not code edits.
Never put collector credentials or upload tokens in `EXPO_PUBLIC_*` variables.

| Caller | API | OTLP traces |
| --- | --- | --- |
| Backend container | — | `http://lgtm:4318` (base endpoint) |
| Host / iOS simulator | `http://127.0.0.1:8000` | `http://127.0.0.1:4318/v1/traces` |
| Android emulator | `http://10.0.2.2:8000` | `http://10.0.2.2:4318/v1/traces` |
| Physical phone | Computer's LAN IP, port 8000 | Same LAN IP, port 4318, `/v1/traces` |

For a phone, use the existing `.env.phone.compose.yaml` API binding described in
the mobile README, and set `OTLP_BIND_ADDRESS` to the computer's LAN IP. Include
both override files in the Compose command. Allow those ports on the trusted
development network. Grafana remains bound to loopback. Expo's Metro tunnel does
not tunnel the API or collector. Native requests do not use browser CORS; Expo
web uses the exact `EXPO_WEB_ORIGIN` (default `http://localhost:8081`).

## Configuration and lifecycle

| Setting | Behavior |
| --- | --- |
| `TELEMETRY_ENABLED=false` | Backend global opt-out, including Sentry |
| `APP_ENVIRONMENT` | Defaults to development with Django DEBUG, production otherwise |
| `APP_RELEASE` | Backend resource version and Sentry release; default `0.1.0-dev` |
| `OTEL_SERVICE_NAME` | Default `veriwell-backend` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | OTLP/HTTP base URL for all backend signals; no default export |
| `OTEL_EXPORTER_OTLP_{TRACES,METRICS,LOGS}_ENDPOINT` | Optional complete signal URL overrides when the base endpoint is enabled; traces can also run alone |
| `OTEL_EXPORTER_OTLP_HEADERS` | Server-side collector authentication; never logged |
| `OTEL_TRACES_SAMPLER_ARG` | Ratio 0–1; empty uses 1 for development/local/test and 0.1 elsewhere |
| `SENTRY_DSN` | Optional backend EU project DSN |
| `EXPO_PUBLIC_TELEMETRY_ENABLED=false` | Mobile deployment-wide opt-out |
| `EXPO_PUBLIC_APP_ENVIRONMENT` | Mobile environment; defaults from development mode |
| `EXPO_PUBLIC_APP_RELEASE`, `EXPO_PUBLIC_APP_DIST` | Release/build identity; upload tooling must use identical values |
| `EXPO_PUBLIC_OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | Full mobile traces URL; empty disables export; release builds require HTTPS |
| `EXPO_PUBLIC_OTEL_TRACES_SAMPLE_RATE` | Defaults to 1 in dev, 0.1 in release |
| `EXPO_PUBLIC_SENTRY_DSN` | Optional mobile EU project DSN |

Server setup lives in `server/telemetry/`. `initialize()` runs **before application
construction** in WSGI/ASGI, once per PID. It does not run in settings or
`AppConfig.ready()`. Each worker gets a fresh random `service.instance.id`; an
environment-supplied instance ID is not reused across workers. Uvicorn reload
parents do not import the application. Django runserver initializes via WSGI in
its serving process. No background worker packages are installed.

Production assumption: Uvicorn with its own spawned workers, without `--reload`.
For Gunicorn WSGI, use `preload_app=False`: each worker must import the app after
fork. Do not preload an initialized SDK into a parent. If adopting another
pre-fork server, use its post-fork hook before constructing the Django handler.
Providers and export threads must not be inherited from a running parent.

Production backend sampling deliberately **ignores remote sampled flags** and
applies its own configured ratio to remote ingress. Local child spans inherit
that decision. Trace IDs still propagate. Mobile and backend use ratio sampling
on the trace ID, so equal ratios tend to retain the same traces. Client-supplied
trace IDs/flags are untrusted and sampling is not abuse protection: ingress rate
limits are required. Do not configure standard `parentbased_always_on` at public
ingress. Unsampled requests still contribute to RED and DB metrics.

## Expo Go, web, and native builds

The entry initializes telemetry before Expo Router. A global promise/provider
survives Fast Refresh: no duplicate init, listeners, or export timers.
`isRunningInExpoGo()` distinguishes Go from dev clients; SDK 58's `storeClient`
constant alone is insufficient. Resources and Sentry tags carry
`veriwell.runtime=expo-go|dev-build|release|web`.

| Feature | Expo Go / web | Native development/release build |
| --- | --- | --- |
| Manual OTel spans, API timing, propagation, navigation, diagnostic events | Yes | Yes |
| JS errors and unhandled rejections | Sentry JS layer | Sentry JS layer |
| Native crash reporting | Skipped | Native privacy bridge after preference restoration |
| Release symbols and source maps | Metro-based or unsymbolicated Go stacks | Upload during configured release builds |

Go prints one dev-only notice. No Sentry native module is required for Go startup.
Config-plugin imports run in Expo's Node configuration process, not inside Go.
No automatic browser fetch instrumentation, Zone.js, or async-context patching is
used. Pass a parent context explicitly across awaits and concurrent actions.
The pinned OTel exporter uses fetch; its batch processor guards DOM access. OTel
JS does not officially support every React Native configuration; keep the pins
and run the Metro/device checks after upgrades.

The Sentry plugin and our native privacy bridge require a **native rebuild**.
Run `npx expo prebuild` to update generated native projects, then your usual
`expo run:android` / `expo run:ios`. Do not use `--clean` against hand-edited native
projects without reviewing/backing them up. Expo Go still runs the same JS.
EAS is optional; no EAS profile is required by these changes. If using EAS later,
provide the same environment settings to each profile and rebuild after adding
native modules. A development client package is needed only if adopting that
particular EAS development-client workflow.

Native init is intentionally deferred until JS has restored the persisted opt-out.
Crashes before that point are not captured. Android Java crashes and supported iOS
native crashes are enabled; Android NDK minidumps are disabled because they may
contain application memory. Native performance/frame instrumentation, replay,
automatic network breadcrumbs, screenshots, and view hierarchy attachments are
disabled. Both native and JS events are filtered, not just JS `beforeSend`.

## Opt-out and privacy

Settings → **Share diagnostics** controls a persisted device-local preference.
Telemetry is disabled until storage is read. Opt-out stops spans/events/logs,
discards queued spans, closes Sentry/native capture, and deletes the native cache.
Already transmitted data cannot be recalled. A storage-write failure still stops
capture for the session and displays an error so the user can retry. Opt-in and
opt-out writes/shutdowns are serialized. The environment opt-out always wins.

First-party API calls send `X-Telemetry-Opt-Out: 1` when diagnostics are disabled.
The backend suppresses their HTTP/DB instrumentation, optional OTLP logging, and
Sentry events. Safe infrastructure stdout logs may still exist. Aggregate gateway
capacity metrics should remain independent of optional application telemetry.

`PrivacyMiddleware` runs before OTel; OTel runs before the existing security,
session, CORS, and auth middleware. A small adapter to pinned instrumentor
`0.66b2` skips its hooks for opted-out requests: that version's Django middleware
does not respect generic suppression for HTTP metrics. Recheck this adapter on
upgrades. Generic suppression still prevents DB spans/metrics for readiness and
opted-out requests. `/healthz`, `/readyz`, `/health/live`, `/health/ready`, and
static files are excluded. Health checks never depend on exporters.

Allowed: method, route **template**, status, operation type, timing, approved
outcome enums, release/environment, coarse OS/device class, and trace/span IDs.
No user/account IDs are emitted, stable or rotating. Backend worker instance IDs
identify a process only. No mobile installation/device identifier is collected.

Forbidden: request/response bodies; auth/cookie/header values; raw URLs or query
strings; email/name/phone/location; health measurements; meal/medication contents;
notes/search strings; arbitrary event props; raw SQL or bound parameters; locals;
source-context lines; exception messages containing user data. Headers use an
allowlist: HTTP credentials are used for requests but never copied to telemetry.

Both span exporters sanitize SDK-generated attributes, events, status messages,
and links before network export. Only `traceparent` is extracted at ingress;
untrusted vendor `tracestate` and baggage are discarded, and exporters strip
tracestate again. Backend SQL text (`db.statement`, `db.query.text`)
and parameters are explicitly dropped, even when query text contains literals.
Logs serialize registered event names and safe fields, never arbitrary formatted
messages or exception strings. Unknown routes become `unmatched`.

Sentry sets `send_default_pii=False`, `max_request_body_size="never"`,
`include_local_variables=False`, and `include_source_context=False` on Python.
Mobile disables PII collection and strips context/locals/messages in JS and
native filters. Error types, stack locations, debug IDs, release and environment
remain available. IP storage is suppressed with `0.0.0.0` in event user context.
Configure Sentry project-level IP/data scrubbing as an additional safeguard.
Source-map/debug artifacts are build artifacts stored in the chosen EU project;
runtime source-context collection remains disabled.

## Sentry EU and coexistence

Create/select an **EU Sentry organization** (Frankfurt storage) and separate
backend/mobile projects. EU residency is an organization choice, not an SDK flag;
changing an existing US organization requires a new EU organization. Both SDK
wrappers reject DSNs whose HTTPS host does not end in `.ingest.de.sentry.io`.
An invalid/non-EU DSN disables reporting without printing it. Do not enter real
DSNs or tokens into committed examples. EU storage does not mean every Sentry
account/organization metadata operation occurs in the EU; review Sentry's policy.

OTel owns recorded traces and `traceparent`. Sentry tracing, profiling, replay,
request failure capture, and propagation are disabled. Python uses only explicit
error integrations, with no logging integration that would double-report errors.
Sentry's JS error handler owns global error/rejection capture; Hermes supports
one rejection tracker, so do not install another. App boundaries capture render
errors. Error tags carry the relevant OTel IDs when available, without creating
another trace. Expected DRF validation responses retain the existing contract;
unexpected exceptions return `None` from the handler, allowing DRF to re-raise.
The regression test verifies `got_request_exception` fires once for a RuntimeError.

For release builds set, in the build environment:

```dotenv
EXPO_PUBLIC_APP_ENVIRONMENT=production
EXPO_PUBLIC_APP_RELEASE=veriwell-mobile@0.1.0+YOUR_COMMIT
EXPO_PUBLIC_APP_DIST=YOUR_PLATFORM_AND_BUILD_NUMBER
EXPO_PUBLIC_OTEL_TRACES_SAMPLE_RATE=0.1
SENTRY_ORG=your-eu-organization
SENTRY_PROJECT=your-mobile-project
SENTRY_AUTH_TOKEN=BUILD_SECRET_ONLY
SENTRY_UPLOAD_ENABLED=true
```

Use `npm run build:android:release` or `npm run build:ios:release`. The wrapper
passes identical `SENTRY_RELEASE`/`SENTRY_DIST` to artifact tools and public
release/dist to runtime. Native capture receives those same values after startup.
Sentry's Metro serializer injects Debug IDs, composed with NativeWind and SVG
handling. The Expo plugin adds source-map and iOS debug-symbol upload steps.
For local/debug builds upload remains disabled by default. If calling EAS or
Gradle/Xcode directly, set `SENTRY_RELEASE`, `SENTRY_DIST`, and
`SENTRY_DISABLE_AUTO_UPLOAD` consistently yourself. Changing release/dist after
building without re-uploading matching artifacts breaks symbolication.

Android Java release stacks are readable when unminified (the current default).
If enabling R8/minification later, enable the Sentry Android Gradle mapping upload
integration and verify a release error before shipping. Do not enable native
source inclusion. Native iOS dSYMs must match the exact binary. No source-map
upload is attempted for Expo Go. EAS Update is not currently configured; if added,
upload each update's maps with matching release/dist and Debug IDs.

## Adding spans, metrics, events, and logs

Service names are `veriwell-backend` and `veriwell-mobile`. Follow OTel semantic
conventions; application attributes/metrics use `veriwell.`. Keep names static,
route templates bounded, and values drawn from small enums. Trace IDs belong in
logs/exemplars, never metric labels. New attributes require privacy-review updates
to the allowlists; do not widen them to accept arbitrary dictionaries.

Backend custom operation (use a registered operation label if extending naming):

```python
from opentelemetry import trace
from telemetry.metrics import operation_counter

completed = operation_counter("veriwell.operations.completed")
with trace.get_tracer("veriwell.business").start_as_current_span("operation"):
    # Application work, with no payload copied to instrumentation.
    completed.add(1, {"veriwell.outcome": "success"})
```

Metrics are unsampled. The built-in `http.server.request.duration` histogram
provides RED; `db.client.operation.duration` measures PostgreSQL queries. Views
drop unapproved labels. Grafana queries sum per-worker series and account for
counter resets. Error rate panels distinguish server failures (5xx) from 4xx.

Mobile action and explicitly parented API call:

```typescript
import { withSpan, tracedFetch, track, log } from "./src/telemetry";

await withSpan("operation", async context => {
  await tracedFetch(fetch, `${apiBaseUrl}/api/v1/me/`, { method: "GET" }, context);
});
track("action.completed", { outcome: "success" });
log("info", "operation.completed", { outcome: "success" });
```

Use the existing API wrappers for real calls so auth/cancellation/retry rules
remain intact. Each attempt gets a client span. The login button already creates
an `auth.sign_in` action and passes context to token/profile API spans. Other
requests start their own client trace unless an action context is passed.
New API layers should reuse `instrumentedFetch` or `tracedFetch`; never patch
global fetch, which would recursively instrument exports. Navigation records
Expo Router file segments (`[id]`, not actual IDs), without search parameters.

Mobile logging uses `log()` above: safe development console JSON and sampled
diagnostic spans in the normal bounded OTel queue. No separate mobile logging SDK,
automatic console capture, or high-volume remote INFO stream is added. Use
`captureError()` from `src/telemetry/start` for errors needing Sentry. Neither
`log()` nor `track()` is an analytics or audit channel.

## Production mobile OTLP ingest plan

Do **not** publish the LGTM/collector receiver directly to the internet or place a
vendor ingestion secret in the app. Point the release variable at a dedicated EU
gateway such as `https://telemetry.example/mobile/v1/traces`:

```text
mobile → TLS gateway /mobile/v1/traces → private collector → chosen storage
backend → private authenticated collector endpoint
```

Deploy the gateway before the first release; it is not deployed by this local
stack. Keep the gateway, collector, and storage in the chosen EU region.

1. Accept only POST OTLP/HTTP JSON traces on that path; reject logs, metrics,
   arbitrary proxy paths, unknown content encodings, and oversized payloads.
   Start with 64 KiB decompressed requests, 32 spans/request, bounded JSON depth,
   and a 5-second request timeout. Validate OTLP IDs/timestamps and bounded names.
2. Anonymous pre-login telemetry needs no embedded shared secret. Treat it as
   untrusted public input. Apply per-IP and global rate/concurrency quotas and a
   daily ingestion budget; return 429/Retry-After when exceeded. CORS is not
   authentication. Optional future attestation/session tokens must be short-lived
   and obtained at runtime, not shipped as app secrets.
3. Rebuild/allowlist the payload at the gateway: fix `service.name=veriwell-mobile`
   and deployment environment server-side, validate runtime/release values,
   strip user/host/device IDs, all events/links and unknown attributes, and accept
   only registered span names or known route templates. The collector's local
   defense-in-depth filter is not a substitute for public-ingress validation.
4. Strip auth/cookie/forwarded headers before the collector; never log payloads,
   query strings, or tokens. Use short-lived operational IP data only for abuse
   limits, not application telemetry. Permit exact Expo web origins as needed.
5. Authenticate gateway → collector with server-held credentials or mTLS; keep
   receivers/firewalls private. Enforce bounded collector queues, memory, retry,
   retention, and storage budgets. Use server-controlled sampling as another
   budget, without trusting mobile sampled bits.

A reverse proxy can enforce TLS/path/size/rate limits, but a validating gateway
or collector ingress processor is still required for payload/schema controls.
The current mobile exporter already targets any full HTTP endpoint and sends no
secret headers, so this requires environment/build changes, not app code changes.
Backend exports should use a separate private authenticated ingress.

## Celery recipe (future; not installed)

When adding Celery, install its matching OTel instrumentor (currently
`opentelemetry-instrumentation-celery==0.66b2`) alongside the worker dependency.
Keep it aligned with the SDK/contrib pins at that time. Do not import Celery from
web-only telemetry code today.

```python
from celery.signals import worker_process_init, worker_process_shutdown
from opentelemetry.instrumentation.celery import CeleryInstrumentor
from opentelemetry import trace
from telemetry.bootstrap import initialize

@worker_process_init.connect(weak=False)
def init_worker(**kwargs):
    initialize()  # after fork, creates worker-local providers/instance ID
    CeleryInstrumentor().instrument()

@worker_process_shutdown.connect(weak=False)
def stop_worker(**kwargs):
    trace.get_tracer_provider().force_flush(timeout_millis=2000)
```

Also call `CeleryInstrumentor().instrument()` in each task-producing web process
after its normal initialization so W3C context reaches task headers. Configure a
separate worker service name if desired. Do not initialize providers in Celery's
prefork parent. Atexit shutdown handles normal exits; shutdown hooks are best
effort for forced termination. Add `CeleryIntegration` to explicit Sentry error
integrations only then; retain errors-only tracing and the same redaction.
Do not export task arguments/results or broker credentials. Extend safe operation
names/attributes deliberately, and verify retries and producer/consumer linkage.

## Verification and deployment gate

```bash
# From repository root, after migrations, with dev sampling=1:
python3 scripts/observability-smoke.py

# Mobile: supported Node version, then real Android/iOS Metro resolution:
cd mobile
npm run typecheck
npm run lint
npm run check:telemetry:metro
npm run test:jest -- --runTestsByPath src/telemetry/telemetry.test.ts src/telemetry/start.test.ts
```

The smoke script sends a synthetic mobile root and an invalid login request
(400 in the current auth contract). It verifies `X-Trace-Id`, waits for Django
and DB spans in Tempo through Grafana, and rejects fake credential markers or
SQL text in stored traces. Override `SMOKE_API_URL`, `SMOKE_OTLP_URL`,
`SMOKE_GRAFANA_URL`, `GRAFANA_USER`, and `GRAFANA_PASSWORD` for local networking.
It does not replace real device verification or verify Sentry credentials.

Implementation checks completed locally:

- Before feature work: real Android/iOS Metro browser OTel resolution and a
  linked Django/psycopg 3.3.6/PostgreSQL 17 query span in an isolated database.
- Real app Android/iOS Metro bundles after Sentry/NativeWind configuration.
- Stored mobile → Django → DB synthetic trace; same ID in Loki request logs;
  HTTP/DB histogram series present; fake auth/body values and SQL text absent.
- Health and opted-out requests excluded from RED counts; instrumentor adapter
  required to satisfy opt-out for this pinned SDK.
- Backend suite with a non-superuser RLS test role; mobile typecheck/lint and
  privacy/context/idempotency tests. Run mobile tests with the repository's CI
  setting `EXPO_PUBLIC_USE_MOCKS=false`; omitting it changes the existing demo-mode
  tests' behavior.
- Sentry's real Python SDK captured an exception into an in-memory transport:
  one event, release/environment and OTel tags, redacted payload, and no opted-out
  event. Mobile's pre-send filter was checked with fake PII too. These checks do
  not establish delivery to a real Sentry project.
- Android generated privacy bridge and app Kotlin/Java compilation; iOS prebuild
  registration. iOS compilation requires macOS/Xcode.

Still required on devices and with real EU Sentry projects:

- [ ] Launch Expo Go, sign in via the actual button, and find its linked trace.
- [ ] Repeat in the rebuilt native development app; filter by runtime tags.
- [ ] Trigger a controlled JS exception and unhandled rejection in each runtime;
  confirm one event, release/environment/runtime tags, no PII, and OTel IDs where
  an action context exists. Remove temporary test actions afterwards.
- [ ] Verify the top-level boundary's safe fallback and retry.
- [ ] Trigger a native crash **only in a disposable development build**, restart,
  and inspect its envelope for privacy. Never crash a user's real session.
- [ ] Confirm a release JS error and iOS native stack are symbolicated using
  artifacts from that exact build. Android mapping upload is required if R8 is enabled.
- [ ] Toggle diagnostics off, relaunch offline/online, and confirm no optional
  exports or cached native-event uploads. Restore preference and verify opt-in.
- [ ] Exercise collector offline/429/timeout cases; confirm bounded queues,
  responsive UI, no export recursion, and no background request replay.

Before first deploy:

- [ ] Set production environment/release/dist and lower sampling; keep backend
  ingress decisions independent of remote sampled flags.
- [ ] Provision EU Sentry organization/projects and build-only upload credentials;
  confirm EU DSNs, project scrubbing/IP settings, artifact retention/access.
- [ ] Deploy/validate the EU mobile gateway above, private backend OTLP ingress,
  TLS, authentication, origin restrictions, quotas, payload limits, and budgets.
- [ ] Replace local LGTM with managed/operated storage; set explicit retention,
  backups, encryption, deletion procedures, and access controls for each signal.
- [ ] Verify Uvicorn worker lifecycle and distinct instance IDs; no preloaded SDKs.
- [ ] Repeat privacy inspection against outgoing payloads for fake PII in bodies,
  headers, URLs, SQL literals, exceptions, and event props, including native events.
- [ ] Complete the device/release checks above; the synthetic smoke is insufficient
  evidence of native crash delivery or release symbolication.

References: [OTel React Native limitations](https://opentelemetry.io/docs/demo/services/react-native-app/),
[Sentry Expo setup](https://docs.sentry.io/platforms/react-native/guides/expo/),
[native events bypass JS filtering](https://docs.sentry.io/platforms/react-native/configuration/filtering/),
[Sentry EU storage](https://docs.sentry.io/organization/data-storage-location/),
[Celery lifecycle](https://opentelemetry-python-contrib.readthedocs.io/en/latest/instrumentation/celery/celery.html).
