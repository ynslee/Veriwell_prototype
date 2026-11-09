# Translation delivery and release-key contract

Implemented by `server/translations/`, with URL wiring in `server/config/urls.py`.

## Language bundles

`GET {TRANSLATIONS_BASE_URL}/v1/translations/{lang}` is public and does not process app authentication. The base tag must be enabled in the registry generated from `mobile/src/i18n/languages.ts`; unknown/disabled tags return 404. Each response contains all retained namespaces:

```json
{
  "lang": "fi",
  "resources": {
    "common": { "actions": { "save": "Save" } }
  }
}
```

Resources are nested JSON objects with string leaves. English is permanently bundled by the app; only non-English languages need downloading. English, Finnish, Swedish and German have locale resources; availability follows the enabled language registry. See [localisation architecture](i18n-architecture.md) for selection and cache behavior.

The server serializes deterministically as UTF-8, hashes the exact response bytes with SHA-256 and returns a quoted strong `ETag`. It honors `If-None-Match`, including validator lists, weak comparison for GET, and `*`, with an empty 304 response. Both 200 and 304 carry `ETag` and `Cache-Control: no-cache`. Browser CORS configuration permits `If-None-Match` and exposes `ETag`. No CDN configuration is required by this implementation.

The client permits at most 1 MiB per response, checks the requested language and recursively rejects arrays, non-string leaves, unsafe object keys and excessive nesting. Invalid payloads never replace a valid cached bundle. These checks are independent of plural categories or text direction.

## Source files and packaging

Locale JSON remains under `mobile/src/i18n/locales/<lang>/<namespace>.json`. Only English is imported by app code. `mobile/scripts/package-i18n-server.ts` exports the registry and copies locale files into server-only assets:

```bash
cd mobile
npm run i18n:server-assets
```

Local Python execution reads `server/translation-assets/` by default; `I18N_TRANSLATIONS_ROOT` can override it. Docker uses a repository-root build context and a small Node build stage to generate `/opt/translations/`. The final Python image includes those assets without requiring Node at runtime. Compose mounts locale source read-only for local editing. Rebuild after changing registry availability. Client locale source and backend packaging share this repository.

## Release manifests

`POST /v1/i18n/releases` accepts:

```json
{
  "appVersion": "1.4.0",
  "runtimeVersion": "1.4.0",
  "buildNumber": "123",
  "updateId": null,
  "gitSha": "abc123",
  "generatedAt": "2026-10-29T00:00:00Z",
  "keys": ["common:actions.save", "items:count"]
}
```

Keys are sorted, deduplicated, namespace-qualified base keys. All six CLDR plural suffixes collapse to the same base. Native/store releases use `updateId: null`; OTA releases require the actual published update identifier. Generate one manifest per distinct update ID when a provider publishes separate platform updates. The metadata identifies the code that was released, not whichever commit happens to be current later.

Release identity is `(appVersion, runtimeVersion, buildNumber, updateId, gitSha)`. Initial registration returns 201 with `{ "id": "<uuid>", "supported": false }`; an identical retry returns 200. Changing the key set for an existing identity returns 409. Invalid metadata/keys return 400. Registration cannot set support status.

Registration and the read-only key listing require `Authorization: Bearer <CI credential>`. Set `I18N_RELEASE_UPLOAD_TOKEN` securely on the server and as the corresponding GitHub Actions secret. An unset server token disables access. Never use an `EXPO_PUBLIC_*` variable for this credential. The app's public GET requests contain no authentication token.

## Explicit support and key removal

Uploading a manifest does **not** mark it supported. Operators must explicitly select releases:

```bash
python manage.py set_i18n_release_support <release-uuid> --supported
python manage.py set_i18n_release_support <release-uuid> --unsupported
```

The bundle contains the union of base keys referenced by supported releases, with every available plural form of each retained key. A key is removable only when no supported release references it. The next bundle generation omits removable keys and changes the ETag if the response bytes change. JSON files are never deleted automatically.

**Bootstrap:** register and explicitly mark the intended launch release supported before relying on remote bundles. With zero supported releases, the union is empty and responses contain empty resources; clients retain English fallback. Support is never inferred from dates, uploads or version ordering.

### Testing remote translations locally with Expo

Only English is bundled by Expo. Editing `mobile/src/i18n/locales/de/*.json` changes the backend source, not Metro's resources. The Compose locale mount serves those edits without rebuilding, but the local database must contain a supported release's key manifest first.

Generate a manifest for the current development checkout, then explicitly import it as supported into the local database. From the repository root:

```bash
(cd mobile && I18N_RUNTIME_VERSION=development I18N_BUILD_NUMBER=local npm run i18n:manifest)
docker compose exec -T web python manage.py import_i18n_release - --supported < mobile/artifacts/i18n-release.json
```

Use your usual Compose arguments on the second command, for example `docker compose -f compose.yaml -f .env.phone.compose.yaml exec ...` when testing on a phone. This trusted management command needs no CI upload token. It validates the same schema and immutable release identity as the HTTP endpoint. Omitting `--supported` registers the release without enabling delivery. Keep development manifests in the local database; deployed releases still use their actual release metadata and explicit operator support decisions.

Regenerate/import after adding or renaming UI keys. Plain edits to existing translation values need no new manifest. If a checkout's key set changes without a new commit, use a distinct development build number rather than rewriting an existing identity. Retire obsolete local manifests with `set_i18n_release_support <uuid> --unsupported` when testing key removal.

Verify `GET /v1/translations/de` includes German values such as `resources.settings.screen.title`, rather than an empty `resources` object. The mobile translation URL defaults to `EXPO_PUBLIC_API_BASE_URL`; a phone must use the computer's reachable LAN address. Restart Expo after changing environment URLs.

Cached bundles revalidate on a 30-minute throttle at startup/foreground. To see a translation edit immediately on an already-open app, choose English and then Deutsch in Settings. Explicit selection bypasses the throttle and refreshes the cached ETag in the background; mounted components update when the response arrives. Clearing app storage is unnecessary.

Keep historical keys in English and the relevant locale files while a supported release needs them. The current-code usage checker warns about unused English keys because non-use by the newest code is insufficient evidence for removal. Parity still rejects non-English keys absent from English.

`GET /v1/i18n/keys` returns `{ "keys": [...] }`. Each row includes `key`, languages containing it, releases referencing it (with version/runtime/build/update/SHA/support metadata), and `removable`. It includes both catalog-only keys and historical release keys. This endpoint is read-only and uses the CI credential; no operator dashboard is included.

## Release tooling and CI

The scripts are provider-independent. No EAS package, account, project configuration or publishing workflow is introduced. The scripts expose the same release metadata independently of a store/OTA provider.

From `mobile/`, configure `I18N_APP_VERSION`, `I18N_RUNTIME_VERSION`, `I18N_BUILD_NUMBER`, `I18N_RELEASE_KIND` (`build` or `update`), and `I18N_UPDATE_ID` for updates. `I18N_GIT_SHA` defaults to the checked-out commit; `I18N_MANIFEST_PATH` defaults to `artifacts/i18n-release.json`.

```bash
npm run i18n:manifest
npm run i18n:upload
# Or validation, generation and upload together:
npm run i18n:release
```

Uploads additionally require `I18N_RELEASES_BASE_URL` and the CI-only token. Configure the base URL as a GitHub Actions repository variable and the token as a secret. Upload failures fail the release-registration job; its generated manifest remains an artifact.

`.github/workflows/i18n-checks.yml` runs parity, extraction tests, TypeScript/lint, mobile tests and backend checks on PRs and branch pushes. Its validation-only manifest is not registered as a release. `.github/workflows/i18n-release.yml` is reusable through `workflow_call` and manually dispatchable with the exact release commit and metadata. Call it after each successful store build or OTA publish once the release pipeline is selected. It retains the manifest and registers it with the backend. It does not build or publish an app itself.

Existing store/OTA publishing automation does not exist in this repo, so connecting the registration workflow to that automation remains a release-tooling decision. Runtime/build metadata is required, rather than synthesized from absent native configuration.

## Operations

Translation tables store release/key metadata, independently of account preferences and health records. Schema and grants follow the [backend setup](../server/README.md#migrations-and-checks). App profile language synchronization is not implemented. Changes to native supported locales require a **new native build**, not an OTA update.

Translators edit the repository locale JSON. There is no translator submission/review service or minimum-client-schema enforcement endpoint.
