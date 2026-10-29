# Remote translation delivery and release-key tracking — Phase 3

Implemented the client, Django endpoints, release ledger, parity/extraction tooling and provider-independent CI. **Finnish and Swedish are enabled but their files contain English placeholders, needing translation.** No machine translation was performed. English remains the only bundled language and permanent fallback.

No EAS dependency, account, project configuration or publishing workflow was added. A future EAS integration can call the same release-manifest commands. Store/OTA publishing-pipeline selection remains pending, as agreed.

## Client behavior

- AsyncStorage remains the sole persistence dependency. Each language cache entry stores only `etag`, translation `resources`, `fetchedAt`, `lastCheckedAt` and `schemaVersion` under `app.i18n.bundle.<code>`.
- `loadLanguage(code): Promise<void>` keeps its signature. English resolves without I/O. A cache hit registers namespaces immediately and returns without awaiting the network; explicit selection starts background revalidation. A miss downloads, validates, caches and registers before resolving.
- Fetches use `GET {base}/v1/translations/{code}`, `If-None-Match` when cached, a configurable 5-second timeout and typed `TranslationLoadError` reasons. Strong ETags are required. A 200 updates cache/resources; 304 updates only `lastCheckedAt`. Failed background requests keep the existing cache/resources.
- Validation checks requested language, object/namespace shape, recursive string leaves, UTF-8 size (1 MiB), nesting depth and unsafe object keys. Corrupt, oversized or incompatible-schema cache entries are deleted before use. Cache writes are best-effort if storage is unavailable; a valid download can still serve the current session.
- Startup and foreground use a throttled loader path, defaulting to 30 minutes. Explicit selections bypass that throttle; concurrent requests for the same language share one request. Failed revalidation attempts are throttled in memory for the current session; successful check times persist in the cache.
- Downloads may overlap. Selection revisions guard persistence and activation so a late earlier request cannot replace the latest selection. Completed requests for inactive languages may update their own cache/resources, as approved; they never change the active language.
- Startup download failure selects English for the session without changing the supported saved preference. It retries at the next launch or foreground. Foreground failures do not open a dialog.
- The picker retains its current language/preference on download failure, displays the requested localized non-blocking error and retry action, and shows the pending native language name in the row. Options remain usable so a later choice can supersede an earlier download.
- Startup prunes translation entries other than the active language and any stored explicit choice. The `system` sentinel is never treated as a cached language. Other AsyncStorage entries are preserved.
- i18next subscribes React to resource-store additions/removals. A mounted-component test verifies a background 200 changes rendered text without calling `changeLanguage` or restarting.
- Components → hooks → services → APIs is preserved. HTTP and storage access live in API adapters; payload validation is pure; loading and preference orchestration remain outside React.

The base URL is configured by `EXPO_PUBLIC_TRANSLATIONS_BASE_URL`, with the existing API base URL as the default. Optional timeout/revalidation settings are shown in `mobile/.env.example`.

## Languages and bundled resources

`languages.ts` now enables English, Finnish and Swedish; German and Korean remain disabled. The development-only fixture, metadata flag, override helpers and `__DEV__` loading branch were removed.

Finnish and Swedish each have the same ten namespace filenames and all 758 English leaf keys. Their contents were verified equal to English so placeholder status is explicit. Only three new picker keys were added to English; existing English text was preserved.

Native supported locales derive from the same enabled registry and resolve to English/Finnish/Swedish for both platforms. This requires a **new native build**, not an OTA update.

`scripts/check-i18n-imports.ts` audits the application's TypeScript import graph, including imported JSON. It finds exactly ten English JSON files and no non-English locale imports. A positive-control test adds a Finnish JSON import and verifies failure. This check runs with `check:i18n` in CI. The backend asset packager uses filesystem access and is outside the app import graph.

## Backend and release support

The implemented API and operational contract are in [i18n-backend-contract.md](i18n-backend-contract.md), with implementation in `server/translations/`:

- Public `GET /v1/translations/{lang}` generates deterministic UTF-8 bundles, strong content-derived ETags, conditional 304 responses and `Cache-Control: no-cache`. Unknown and disabled languages return 404.
- CI-authenticated `POST /v1/i18n/releases` registers immutable manifests idempotently. Different OTA update IDs identify different releases. Attempts to change an existing release's key set return 409.
- CI-authenticated, read-only `GET /v1/i18n/keys` lists each key, languages containing it, releases using it and removability.
- The release/key tables store metadata independently of account and health data. No profile-language synchronization was added.
- Operators explicitly mark a registered release supported/unsupported with `set_i18n_release_support`. Uploads default to unsupported and cannot set that flag. Bundles contain the union of keys referenced by supported releases, retaining all available plural forms. Removable keys disappear from the next generated bundle; source JSON is not deleted automatically.
- With no supported releases, that union is empty. Register and explicitly mark the launch release supported before relying on remote bundles. English remains available to clients throughout.
- The Docker build packages locale JSON and a generated registry from the monorepo. Compose uses a repository-root build context and a read-only locale mount. Browser CORS permits `If-None-Match` and exposes `ETag`.

Deployment requires applying the Django migration, reapplying the SQL grants, configuring the CI credential/server URL, registering the intended release and explicitly enabling its support. The contract documents the commands and bootstrap sequence. No production database was changed during implementation.

## Key extraction, parity and CI

The Phase 1 AST scanner was extended into one shared extractor. Both the usage check and manifest generator consume it; there is no second key extractor. It resolves literal calls, `<Trans>` attributes, constants and statically typed key maps. Unresolved computed keys fail with file/line unless explicitly annotated. Keys are namespace-qualified, sorted, deduplicated and collapsed across all six CLDR plural suffixes.

Unused English keys now produce retention warnings. Current-code non-use cannot authorize deletion while a supported older release may still need the key. Missing English keys still fail; non-English extras still fail parity.

Parity checks cover missing/extra base keys, per-language required plural categories, interpolated placeholder sets, indexed Trans tags and empty non-English strings. Missing enabled keys fail; missing disabled keys warn. Tests include Arabic's six categories and Korean's single category without requiring English's exact suffix set.

CI additions:

- `.github/workflows/i18n-checks.yml`: PR/branch validation, parity, import-graph checks, extraction/script tests, mobile type/lint/tests, a validation-only manifest artifact and PostgreSQL-backed backend checks.
- `.github/workflows/i18n-release.yml`: reusable/manual release registration with exact commit, app/runtime/build metadata and optional OTA update ID. It generates and retains an artifact, then uploads with a CI-only credential. Update releases require an actual update ID.
- `npm run i18n:manifest`, `i18n:upload` and `i18n:release`: provider-independent commands suitable for a future store pipeline, OTA provider or EAS hook.

This repository still has no store-build or OTA-publish pipeline to attach automatically. The reusable registration workflow is ready to be called after each successful build/publish when that tooling is chosen. Hosted GitHub Actions execution results were not verified here; the local checks below were run. No store build, OTA publish or release-manifest upload to a production backend was performed.

## Validation results

TypeScript, lint and focused tests were run after each requested stage. Final validation used Node 26.11.1 and an isolated PostgreSQL 17 Docker instance:

| Check | Result |
| --- | --- |
| Mobile `tsc --noEmit` and full ESLint | Passed, no warnings |
| Parity | Passed for English, Finnish and Swedish; 758 leaves each |
| Manifest generation | Passed; 733 sorted base keys with release identity metadata |
| App import graph | Passed: ten English JSON imports, no remote locale imports |
| Script tests | Passed: parity, extraction/annotations, artifact upload and import-graph guard |
| Full mobile Jest | **534 passed, 2 skipped, 2 pre-existing failures** |
| Design-system tests and TypeScript project | Passed |
| Full backend pytest | **42 passed**, including 11 new translation cases |
| New backend code Ruff/format and mypy | Passed; 11 source files type-checked |
| Django migration consistency | Passed: no changes detected |
| Docker backend build | Passed, including server-only translation packaging |
| Workflow YAML parsing | Passed |
| Expo production export | Passed for web, Android and iOS, with source maps |
| Fixture-removal scan | No fixture code, metadata flag or development override remains in `src/i18n/` |
| Placeholder comparison and existing English values | Placeholders match English; existing English leaves unchanged |
| `git diff --check` | Passed |

Loader/caller coverage includes cached 304, updated 200 with a mounted-component re-render, offline/timeout/HTTP errors, corrupt cache, schema mismatch, wrong language, non-string leaves, arrays, oversized responses, unsafe keys, in-flight deduplication, throttling, pruning, rapid Finnish→Swedish completion order, startup preference preservation, picker failure/retry and visible download progress.

Backend tests verify public access independent of app login, disabled/unknown 404s, exact strong ETags, 304 behavior, all plural suffixes, CORS, CI credentials, immutable/idempotent registration, distinct OTA identities, explicit support, bundle union/removal and key listing.

Existing unrelated failures were preserved:

- `mobile/features/glucose/components/GlucoseForms.test.tsx:354` and `:381`: the two hidden-trend-editor expectations already documented in Phases 1/2. Full mobile CI will report these failures until addressed; they were not suppressed.
- Full-backend Ruff reports the existing long TODO comment at `server/accounts/serializers.py:46`; full-backend mypy reports the existing `object`-typed lookup at `server/tests/test_glucose.py:165`. The new backend files pass scoped lint/type checks; backend CI checks those files and runs the full pytest suite.

Native device behavior was not manually tested. Production export output is `/tmp/veriwell-phase3-export`; logs, generated validation manifests and test results are under `/tmp/veriwell-phase3-*`. These temporary artifacts may be removed by the environment.

## Needs decision

| Location | Decision/status |
| --- | --- |
| `server/Dockerfile:3`; `mobile/scripts/package-i18n-server.ts:6`; `server/config/settings.py:66` | Current monorepo source/packaging is implemented. If the backend moves to a separate repository, choose a versioned locale/registry package or CI publish artifact and ownership for synchronizing it. |
| `mobile/src/i18n/locales/fi/common.json:1`; `mobile/src/i18n/locales/sv/common.json:1` | Finnish/Swedish need real translations. Decide PR-based JSON submission versus a later translation tool, and name language reviewers/approvers. Placeholder content is not translated content. |
| `mobile/src/i18n/translationBundle.ts:3`; `server/translations/views.py:21` | Cache schema version 1 is enforced by the client. Decide whether the server should enforce a minimum client schema/version and define how clients advertise it. No speculative endpoint gate was added. |
| `mobile/features/auth/api/authApi.ts:78`; `mobile/features/auth/api/authApi.ts:79`; `mobile/features/glucose/api/glucoseEntriesApi.ts:119` | Backend-provided detail, field errors and glucose messages can still be displayed verbatim. Decide server localization versus stable codes with client translation. No `Accept-Language` or profile-language synchronization was added. |
| `mobile/providers/TimePreferencesProvider.tsx:17`; `mobile/features/glucose/hooks/GlucoseProvider.tsx:194`; `mobile/features/medications/components/MedicationScheduleScreen.tsx:67` | No remaining module-level `t()` label evaluation was found in app source. Existing event-time error strings, memoized/seeded tag names and editable dose text can nevertheless retain older translated text after a refresh. Decide stable IDs/error keys versus preserving stored/user-editable text; those feature data contracts were left unchanged. |
| `mobile/src/i18n/loadLanguage.ts:36`; `mobile/src/i18n/languageService.ts:81` | **Confirmed for this phase:** an inactive-language response may refresh only its own resources/cache; only the latest selection can activate. A future bandwidth policy could cancel stale downloads, but cancellation is not required for correctness here. |
| `.github/workflows/i18n-release.yml:1`; `mobile/scripts/extract-i18n-keys.ts:29` | Choose store-build/OTA publishing tooling and connect its successful-release event to registration with resolved runtime/build metadata and real update IDs. EAS remains an option; it is not configured. |
| `server/translations/management/commands/set_i18n_release_support.py:8`; `server/translations/models.py:23` | Decide who operates release support/retirement and when a release is no longer supported. The operator command is implemented; no automatic age/version policy or dashboard was introduced. |

## Files added and changed

Inventory relative to the completed Phase 2 commit `d9544327` follows.

| Change | File |
| --- | --- |
| Added | `.dockerignore` |
| Added | `.github/workflows/i18n-checks.yml` |
| Added | `.github/workflows/i18n-release.yml` |
| Changed | `.gitignore` |
| Changed | `compose.yaml` |
| Added | `docs/i18n-backend-contract.md` |
| Added | `docs/i18n-phase3-report.md` |
| Changed | `mobile/.env.example` |
| Changed | `mobile/.gitignore` |
| Changed | `mobile/app.config.ts` |
| Changed | `mobile/components/LanguageSetting.test.tsx` |
| Changed | `mobile/components/LanguageSetting.tsx` |
| Changed | `mobile/constants/appConfig.ts` |
| Changed | `mobile/hooks/useLanguagePicker.ts` |
| Changed | `mobile/hooks/useLanguagePreferences.ts` |
| Changed | `mobile/jest.config.cjs` |
| Changed | `mobile/package-lock.json` |
| Changed | `mobile/package.json` |
| Added | `mobile/scripts/check-i18n-imports.test.ts` |
| Added | `mobile/scripts/check-i18n-imports.ts` |
| Added | `mobile/scripts/check-i18n-usage.ts` |
| Removed | `mobile/scripts/check-i18n.cjs` |
| Added | `mobile/scripts/check-i18n.test.ts` |
| Added | `mobile/scripts/check-i18n.ts` |
| Added | `mobile/scripts/extract-i18n-keys.test.ts` |
| Added | `mobile/scripts/extract-i18n-keys.ts` |
| Added | `mobile/scripts/i18n/catalog.ts` |
| Added | `mobile/scripts/i18n/extract.ts` |
| Added | `mobile/scripts/package-i18n-server.ts` |
| Added | `mobile/scripts/upload-i18n-manifest.test.ts` |
| Added | `mobile/scripts/upload-i18n-manifest.ts` |
| Changed | `mobile/src/i18n/LiveLanguage.test.tsx` |
| Added | `mobile/src/i18n/api/translationCache.ts` |
| Added | `mobile/src/i18n/api/translationsApi.ts` |
| Removed | `mobile/src/i18n/devLanguageFixture.ts` |
| Changed | `mobile/src/i18n/index.ts` |
| Changed | `mobile/src/i18n/languageService.test.ts` |
| Changed | `mobile/src/i18n/languageService.ts` |
| Added | `mobile/src/i18n/languageSwitching.test.ts` |
| Changed | `mobile/src/i18n/languages.ts` |
| Removed | `mobile/src/i18n/loadLanguage.test.ts` |
| Added | `mobile/src/i18n/loadLanguage.test.tsx` |
| Changed | `mobile/src/i18n/loadLanguage.ts` |
| Changed | `mobile/src/i18n/locales/en/settings.json` |
| Added | `mobile/src/i18n/locales/fi/auth.json` |
| Added | `mobile/src/i18n/locales/fi/coach.json` |
| Added | `mobile/src/i18n/locales/fi/common.json` |
| Added | `mobile/src/i18n/locales/fi/glucose.json` |
| Added | `mobile/src/i18n/locales/fi/history.json` |
| Added | `mobile/src/i18n/locales/fi/medications.json` |
| Added | `mobile/src/i18n/locales/fi/navigation.json` |
| Added | `mobile/src/i18n/locales/fi/settings.json` |
| Added | `mobile/src/i18n/locales/fi/today.json` |
| Added | `mobile/src/i18n/locales/fi/trends.json` |
| Added | `mobile/src/i18n/locales/sv/auth.json` |
| Added | `mobile/src/i18n/locales/sv/coach.json` |
| Added | `mobile/src/i18n/locales/sv/common.json` |
| Added | `mobile/src/i18n/locales/sv/glucose.json` |
| Added | `mobile/src/i18n/locales/sv/history.json` |
| Added | `mobile/src/i18n/locales/sv/medications.json` |
| Added | `mobile/src/i18n/locales/sv/navigation.json` |
| Added | `mobile/src/i18n/locales/sv/settings.json` |
| Added | `mobile/src/i18n/locales/sv/today.json` |
| Added | `mobile/src/i18n/locales/sv/trends.json` |
| Changed | `mobile/src/i18n/resolveLanguage.test.ts` |
| Added | `mobile/src/i18n/translationBundle.ts` |
| Added | `mobile/src/i18n/translationErrors.ts` |
| Changed | `mobile/tsconfig.json` |
| Changed | `server/Dockerfile` |
| Changed | `server/README.md` |
| Changed | `server/config/settings.py` |
| Changed | `server/config/urls.py` |
| Changed | `server/postgres/grant-local-app-privileges.sql` |
| Added | `server/tests/test_translations.py` |
| Added | `server/translations/__init__.py` |
| Added | `server/translations/apps.py` |
| Added | `server/translations/catalog.py` |
| Added | `server/translations/management/__init__.py` |
| Added | `server/translations/management/commands/__init__.py` |
| Added | `server/translations/management/commands/set_i18n_release_support.py` |
| Added | `server/translations/migrations/0001_initial.py` |
| Added | `server/translations/migrations/__init__.py` |
| Added | `server/translations/models.py` |
| Added | `server/translations/serializers.py` |
| Added | `server/translations/urls.py` |
| Added | `server/translations/views.py` |
