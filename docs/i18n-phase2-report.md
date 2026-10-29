# Language detection, selection and persistence — Phase 2

Implemented with the existing AsyncStorage dependency. Production supports English; development additionally exposes the partial Finnish fixture. Existing English resource values and the excluded data fixtures are unchanged. Seven new Settings keys bring the English total to 755.

## Behavior and architecture

- `languages.ts` owns the language codes, native names, availability and directions. Production configuration, runtime resolution and picker options derive from it. No other production code maintains a language-code list.
- The pure resolver applies a supported explicit choice, then the first supported base language from the ordered device preferences, then English. Detection reads `getLocales()` language fields only; country, region, IP and timezone do not select the language.
- `LanguageSetting` → picker/preferences hooks → `languageService` → AsyncStorage/device API adapters follows the requested layer boundaries. React integration lives in a separate module; the service and resource loader do not import React. ESLint enforces these boundaries.
- Only `app.language.preference` is stored, as a language code or the literal `system`. Unsupported saved values are cleared. Concurrent operations are serialized. A resource-load failure leaves the current language and preference intact and reaches the caller; the picker renders a translated error.
- Startup awaits storage, resolution, resource loading and i18next initialization before mounting the app tree. The native splash is held until the ready tree receives its first layout. Storage-read failures fall back to device resolution with a reported preference error; initialization failures reach the existing error handling instead of leaving an indefinite splash.
- Foreground transitions re-read device preferences in system mode. Explicit choices ignore those transitions. Opening the picker refreshes its system-language preview without changing the explicit choice.
- The picker uses the existing dialog and design components, native language names, interpolated system-default text, radio selection state and a checkmark. It stays mounted when switching so its live updates are testable. The entire setting is hidden when only one language is available.
- Display formatters now read the active language. Date headings, calendar months, chart clocks, scatter axes, comparison plurals and memoized chart/trend output update live. Fixed date/time/numeric input and storage contracts are preserved. No date-fns, dayjs or moment dependency/import was found.
- `getActiveLanguage()` and `getDirection()` are exposed. All registry directions are currently LTR. No `I18nManager` calls or directional layout changes were introduced.

## Development fixture and native configuration

`devLanguageFixture.ts` exports eight JSON-shaped translation leaves across `common` and `settings`. TypeScript was used with approval because strict JSON cannot contain the required comments. Every fixture line carries `// TODO(phase-3): remove dev fixture`.

`loadLanguage` is the single resource-loading seam. English is already bundled; a guarded development-only dependency registers the Finnish fixture. Missing Finnish keys fall back to English. Production rejects the fixture language, and a saved development-only choice is cleared in production.

The resolved Expo config contains `supportedLocales: { ios: ["en"], android: ["en"] }`, derived from production-enabled registry entries. The temporary JavaScript fixture is not advertised as a live native translation. Enabling languages for OS per-app settings requires updating the registry and making a **new native build**; it cannot be delivered by OTA alone. The localization and splash-screen native modules also require rebuilding an existing native client.

Installed SDK-compatible packages are `expo-localization ~58.0.5` and `expo-splash-screen ~58.0.12`. `tsx` is a development dependency so Expo config can import the same TypeScript registry. Installed source and the [SDK 58 localization documentation](https://docs.expo.dev/versions/v58.0.0/sdk/localization/) were checked for the locale fields and config-plugin API. Splash startup follows the [SDK 58 splash-screen guidance](https://docs.expo.dev/versions/v58.0.0/sdk/splash-screen/).

## Validation

TypeScript, full lint and focused tests were run after each implementation stage, with failures corrected before advancing. Final checks used Node 26.11.1:

- `tsc --noEmit`: passed.
- Full ESLint, including Expo config and architecture rules: passed with no warnings.
- `check:i18n`: passed, 755 keys, no missing or unused keys. Its scan now includes `src/`.
- Design-system tests and its TypeScript project: passed.
- Resolver: 17 tests passed; **100% statements, branches, functions and lines**. This covers every requested preference-order, tag and fallback case.
- Full Jest with `EXPO_PUBLIC_USE_MOCKS=false`: **517 passed, 2 skipped, 2 failed**. All 41 new Phase 2 tests pass. The two failures are the existing hidden-trend-editor expectations in `GlucoseForms.test.tsx`, documented in the Phase 1 report: “preserves precision and timestamps when editing notes, context, trend, and tags” and “uses the preferred unit and preserves the original record when discarded.” Their underlying screen behavior was left unchanged.
- Real-picker renderer integration passes for screen text, stack titles, tab labels, an already-open modal, formatting, fallback and persisted restart. Extra test-only navigation translations prove that both real navigation setup components subscribe to language changes. A resource-registration merge bug found by this test was fixed.
- Expo production export: passed for web, Android and iOS. Output: `/tmp/veriwell-phase2-release-export`. All emitted files, including native Hermes bundles and web chunks, were scanned for the fixture module name and distinctive fixture strings; none were present.
- Parsed Expo config confirms English-only native supported locales and preservation of the existing plugins/configuration.
- All previous English JSON leaves were compared with Phase 1 commit `38b894c2`; no existing value changed. `git diff --check` passes.

Temporary logs and coverage are under `/tmp/veriwell-phase2-*`; browser results are `/tmp/veriwell-phase2-browser-results.json`. Temporary artifacts may be removed by the environment.

## Manual verification checklist and results

The browser checks below ran against the actual development app in headless Chrome, using mock-mode health data, controlled `navigator.languages`, real picker clicks and localStorage. Foreground changes used browser visibility events. These are automated web results, not native-device manual verification.

| Scenario to verify on a device | Automated evidence | Native manual result |
| --- | --- | --- |
| Device language English, including English preference with a Finnish region tag | Chrome started in English with `en-FI` first; resolver/API tests pass | Not run |
| Device language Finnish with the fixture enabled | Chrome system selection resolved Finnish; resolver/service tests cover Finnish startup and regional tags | Not run |
| Explicit choice overrides device language | Chrome kept explicit English after a foreground change to Finnish | Not run |
| Switch to “System default” | Chrome immediately selected current Finnish and stored literal `system` | Not run |
| Change device language while backgrounded | Chrome system mode followed the second supported preference after the first was unsupported; explicit mode stayed unchanged | Not run |
| Cold start with a saved choice | Chrome reload restored explicit Finnish despite English device preferences; a DOM observer with an English-title positive control saw no English Settings-title flash. A fresh service initialized directly in Finnish. Reload also preserved `system` as a sentinel | Not run |

Chrome reported zero runtime exceptions. The picker and its selected state updated while open. Native visual/splash and OS per-app-language checks still require a rebuilt native app and device: Java/JAVA_HOME and an Android device are unavailable here. As Expo documents, the release native splash should be verified in a release build.

## Needs decision

These existing behaviors are flagged without changing their contracts:

| Location | Decision needed |
| --- | --- |
| `mobile/features/auth/api/authApi.ts:32`; `mobile/features/glucose/api/glucoseEntriesApi.ts:93`; `mobile/src/i18n/languageService.ts:30` | Should requests send `Accept-Language`, or should a user-profile language control emails, pushes and server-generated text? Neither was implemented. `getActiveLanguage()` is available for later wiring. |
| `mobile/features/auth/api/authApi.ts:78`; `mobile/features/glucose/api/glucoseEntriesApi.ts:106` | Backend error detail/field messages are server text. Decide whether the backend translates them or returns stable codes for the client. |
| `mobile/features/glucose/hooks/useEditGlucoseForm.ts:132`; `mobile/features/glucose/hooks/useEditGlucoseForm.ts:137`; `mobile/features/medications/components/LogMedicationScreen.tsx:145` | Browser confirmations and native alerts receive translated strings when opened and cannot react afterward. OS-supplied chrome belongs to the browser/device. Decide whether dialogs should be dismissed/reopened on a language change or retain their original text. |
| `mobile/features/medications/components/ReminderSettingsScreen.tsx:46` | Reminder text currently exists only as a React preview. No scheduling, widgets or share extensions were found. Before implementing those outside-React surfaces, decide how already-scheduled/cached text is regenerated on a language change. |
| `mobile/features/glucose/hooks/GlucoseProvider.tsx:185`; `mobile/features/glucose/hooks/GlucoseProvider.tsx:194`; `mobile/features/medications/components/MedicationScheduleScreen.tsx:67` | Seeded tag names and user-editable medication dose labels/quantities/tags can already contain translated text in state or server records. Decide on stable IDs versus stored display text before relabeling data. Existing data fixtures remain untranslated as requested. |
| `mobile/providers/TimePreferencesProvider.tsx:17`; `mobile/features/glucose/hooks/GlucoseProvider.tsx:101`; `mobile/features/glucose/hooks/useEditGlucoseForm.ts:80`; `mobile/features/glucose/hooks/useGlucoseHistory.ts:25`; `mobile/providers/AppQueryProvider.tsx:19` | Existing error state and query-cache `Error.message` values are translated at creation time. Decide whether those should become error codes/keys for retranslation. The new language feature uses error codes; existing feature state was not refactored. Query caches are in memory, not persisted. |
| `mobile/src/i18n/api/deviceLocales.ts:1`; `mobile/src/i18n/api/languagePreferences.ts:5`; `mobile/hooks/useLanguageBootstrap.ts:14` | Web uses Expo's ordered `navigator.languages`/`navigator.language` detection and AsyncStorage's promise-wrapped localStorage. Startup is client-gated and storage denial falls back with an error code. Decide browser support/private-storage policy, cross-tab preference synchronization, and whether foreground-only following is sufficient for browser language changes. No cross-tab listener or server-rendered language detection was added. |
| `mobile/features/glucose/services/glucose.ts:23`; `mobile/features/glucose/services/glucose.ts:176` | Fixed glucose numeric formatting also feeds precision-preserving input parsing. Its existing ASCII decimal contract is retained. A future decision to localize those numbers needs coordinated display/input parsing rather than replacing `toFixed` alone. |

No imported third-party date/image picker or app permission-request flow was found. The current calendar/clock pickers are app-owned React UI. Native OS language settings and system-dialog labels remain OS-managed; native prompt behavior needs verification on supported platforms.

## Files added and changed

The inventory below covers Phase 2 relative to `38b894c2`.

| Change | File |
| --- | --- |
| Added | `docs/i18n-phase2-report.md` |
| Added | `mobile/app.config.ts` |
| Changed | `mobile/app/_layout.tsx` |
| Added | `mobile/components/LanguageSetting.test.tsx` |
| Added | `mobile/components/LanguageSetting.tsx` |
| Changed | `mobile/eslint.config.cjs` |
| Changed | `mobile/features/glucose/components/CareScreen.tsx` |
| Changed | `mobile/features/glucose/hooks/useGlucoseChart.ts` |
| Changed | `mobile/features/glucose/services/glucoseChart.ts` |
| Changed | `mobile/features/glucose/services/glucoseTrend.ts` |
| Changed | `mobile/features/trends/hooks/useScatterPlot.ts` |
| Changed | `mobile/features/trends/hooks/useTrends.ts` |
| Changed | `mobile/features/trends/services/trends.ts` |
| Changed | `mobile/features/trends/services/trendsComparisonPresentation.ts` |
| Added | `mobile/hooks/useLanguageBootstrap.test.tsx` |
| Added | `mobile/hooks/useLanguageBootstrap.ts` |
| Added | `mobile/hooks/useLanguagePicker.ts` |
| Added | `mobile/hooks/useLanguagePreferences.ts` |
| Added | `mobile/hooks/useSystemLanguage.test.tsx` |
| Added | `mobile/hooks/useSystemLanguage.ts` |
| Changed | `mobile/hooks/useTimePreferences.ts` |
| Changed | `mobile/jest.setup.cjs` |
| Changed | `mobile/package-lock.json` |
| Changed | `mobile/package.json` |
| Changed | `mobile/scripts/check-i18n.cjs` |
| Added | `mobile/src/i18n/LiveLanguage.test.tsx` |
| Added | `mobile/src/i18n/api/deviceLocales.test.ts` |
| Added | `mobile/src/i18n/api/deviceLocales.ts` |
| Added | `mobile/src/i18n/api/languagePreferences.test.ts` |
| Added | `mobile/src/i18n/api/languagePreferences.ts` |
| Added | `mobile/src/i18n/devLanguageFixture.ts` |
| Changed | `mobile/src/i18n/format.ts` |
| Changed | `mobile/src/i18n/index.ts` |
| Added | `mobile/src/i18n/languageService.test.ts` |
| Added | `mobile/src/i18n/languageService.ts` |
| Added | `mobile/src/i18n/languages.ts` |
| Added | `mobile/src/i18n/loadLanguage.test.ts` |
| Added | `mobile/src/i18n/loadLanguage.ts` |
| Changed | `mobile/src/i18n/locales/en/settings.json` |
| Added | `mobile/src/i18n/react.ts` |
| Added | `mobile/src/i18n/resolveLanguage.test.ts` |
| Added | `mobile/src/i18n/resolveLanguage.ts` |
| Added | `mobile/types/expo-config.d.ts` |
| Changed | `mobile/utils/date.ts` |
| Changed | `mobile/utils/datePicker.ts` |
| Changed | `mobile/utils/time.ts` |
