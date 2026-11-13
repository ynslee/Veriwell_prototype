# Localisation architecture

The client uses i18next/react-i18next with English as a permanent fallback. Locale JSON lives in `mobile/src/i18n/locales/<language>/<namespace>.json`. English is the only language imported into the app bundle; other languages are public backend resources.

## Language registry and selection

`mobile/src/i18n/languages.ts` is the shared availability registry for runtime selection, tooling and native build configuration. English, Finnish, Swedish and German are enabled; Korean is registered but disabled. The picker displays native language names. Registry direction metadata is available to consumers; adding a language does not itself establish support for its layout or native platform configuration.

The saved preference is either an enabled base language code or `system`. Resolution uses an explicit supported preference first, then the device's ordered locales reduced to base tags, and finally English. Unsupported stored choices are cleared. A supported saved choice is retained when a download fails; the app can use English for that session without changing the user's preference.

`languageService.ts` owns selection, preference persistence and lifecycle orchestration. `resolveLanguage.ts` is pure resolution logic. API adapters own device locale reads, preference storage, translation HTTP and the public-resource cache. React subscribes through `react.ts`; screens do not fetch bundles or access storage directly.

Selection revisions prevent an earlier download from activating after a newer choice. Downloads may overlap, while persistence and activation are serialized. Failed picker downloads retain the active language, expose a nonblocking error and allow retry. Foreground refresh can retry the selected preference after a startup fallback.

## Resources and rendering

The namespaces are common, navigation, auth, glucose, settings, today, history, trends, medications and coach. English JSON provides compile-time translation-key types through `i18next.d.ts`. Components use translated UI strings; services translate user-facing messages at call time. Interpolated values remain data, not translation keys.

`intl-pluralrules` loads before i18next so Hermes has the plural rules i18next needs. Whole sentences and plural forms live in resources. `format.ts` uses the active language for number/list display. Numeric input parsing, glucose precision, stored units and date-range semantics remain separate feature contracts; changing display language does not reinterpret stored health values.

Adding a resource bundle updates mounted React consumers through i18next's resource-store events. Inactive-language responses can update their own resources/cache but do not change the selected language. Source drug names, user-entered notes, provider food names and clinical values are distinct from translated app UI.

## Bundle cache

`loadLanguage.ts` restores validated AsyncStorage bundles and revalidates through the public translation endpoint. Each language cache contains its quoted ETag, resources, schema version, fetch time and last successful check. The client limits bundle size to 1 MiB and rejects arrays, unsafe keys, non-string leaves, invalid language identity and excessive nesting. Corrupt entries cannot replace valid resources.

A cached bundle can render immediately. Revalidation uses If-None-Match; 304 preserves resources, while a valid 200 updates cache and mounted UI. Startup/foreground requests use a configurable throttle, defaulting to 30 minutes. Explicit picker selection bypasses it. Concurrent requests for one language share an in-flight request; failed attempts are throttled in memory. Cache cleanup retains the active language and an explicit saved preference, without deleting unrelated app storage.

Translation HTTP does not carry app bearer credentials. `EXPO_PUBLIC_TRANSLATIONS_BASE_URL` defaults to the API origin. Language preferences are installation-local rather than synchronized through AccountProfile.

## Backend and release ownership

[The backend contract](i18n-backend-contract.md) describes public bundle delivery and protected release/key metadata. Packaged locale assets and the enabled registry are generated from the mobile source. Compose mounts locale source files for local edits; production images contain packaged assets.

A bundle contains the union of keys referenced by releases explicitly marked supported. A new manifest is immutable and initially unsupported. With no supported releases, the backend returns empty resources and the client keeps English fallback. This separates public key retention from whichever checkout is newest.

Translators edit the existing locale JSON. English retains historical keys needed by supported releases. A current-code unused-key warning is not sufficient evidence for removal. Native supported locales come from the registry and require a native rebuild when changed.

## Tooling and checks

`npm run check:i18n` checks resource parity, interpolation/plural compatibility, typed usage and import boundaries. App imports may reach bundled English but not remote locale JSON. The manifest extractor traverses the entry-point import graph and records base keys plus release identity. Its dynamic usages come from the checked key maps, rather than arbitrary runtime strings.

`i18n:server-assets` packages backend resources; `i18n:manifest` generates release key metadata; `i18n:upload` registers it; `i18n:release` composes checks, generation and upload. CI validates both client and backend and provides a separate release-registration workflow. It does not build or publish store/OTA releases itself. Supported-release selection remains an explicit operator action.

Tests cover resolution, persistence and selection races, cache validation, ETags, mounted text refresh, plural rules, extraction and immutable release/key retention. There is no translation-management dashboard, automatic translator submission pipeline or profile-language synchronization.
