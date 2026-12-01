# VeriWell Mobile

VeriWell mobile prototype with authenticated glucose submission, paginated history,
and local demo features. Editing and deleting server records are not yet connected.

See [observability](../docs/observability.md) for telemetry configuration, Expo Go
limitations, the diagnostics opt-out, Sentry EU, and release artifact uploads.

## Commands

This app uses Expo SDK 58 and React Native 0.88. Use Node 22.13+, 24.3+,
or 26+ (matching the `engines` range in `package.json`). After upgrading SDKs,
rebuild your native development app with `npm run android` or `npm run ios`;
reloading JavaScript alone does not update the native runtime.

```bash
cd mobile
npm install
npx expo start
```

Metro excludes generated `artifacts/` directories, Android build/Gradle/CMake
outputs, and iOS build/Pods directories from its file map and watchers, including
native outputs inside dependencies. Stop Expo and run `npm start -- --clear`
after changing these exclusions to rebuild its cache.

On Linux, `ENOSPC` from `watch` means the per-user inotify watcher limit was
reached; editors and other dev servers share that limit. If it persists after
restarting Metro, check `cat /proc/sys/fs/inotify/max_user_watches`. On a local
development machine, raise the limit with `sudo sysctl -w
fs.inotify.max_user_watches=524288`. To keep it across reboots, add
`fs.inotify.max_user_watches=524288` to `/etc/sysctl.d/99-inotify.conf` and run
`sudo sysctl --system`.

## Frontend mock and real modes

```bash
cd mobile
npm run start:mock  # Fixture data; no backend or real login, even with .env.local
npm run start:real  # Existing JWT login; configure EXPO_PUBLIC_API_BASE_URL
```

These scripts set `EXPO_PUBLIC_USE_MOCKS=true` or `false` and clear Metro's
cache. They use inline environment variables supported by our Linux/macOS
shells. Expo 58 loads standard env files, including `.env.local`; an existing
process variable takes precedence. No `.env.mock` loader or dependency is needed.
Stop Expo before switching modes and reload the app from the new process.

For real mode, copy `.env.example` to `.env.local` and set a reachable API URL.
You may also set `EXPO_PUBLIC_USE_MOCKS` in a standard env file. With plain
`npm start`, a configured API URL selects real mode unless explicitly overridden;
without a URL or flag, development defaults to mock mode. `start:real` requires
an API URL for login/data; without one it retains the existing empty demo fallback.
All runtime env reads live in `constants/appConfig.ts`. `__DEV__` forces mocks off
in release bundles, regardless of the flag. A startup console message identifies
mock mode.

Mock auth starts authenticated as Alex Morgan with a dummy token. Sign-in,
signup, and logout succeed and retain this identity; no auth requests, token
refresh, or SecureStore operations occur. Logout retains session fixture edits.

Typed fixtures live in `fixtures/`, organized by resource and exported through
`fixtures/index.ts`. Edit those modules to update data; reuse the feature DTOs
from `schemas/` or domain types from `types.ts`. Glucose timestamps are relative
to startup: the last 14 days have hourly readings from 07:00 through midnight,
with up to eight minutes of timing jitter and varied glucose values. Future
readings for today are omitted. Fixtures include low/high glucose,
a device reading, null notes, long text, empty tag lists, and unused tags.
Use a date range outside the fixtures or delete manual entries to inspect empty
states. The glucose API pages at 20 entries to exercise loading more history.

Glucose entry create/edit/delete, tag creation, and glucose settings are stored
in memory until the JS session restarts. Medication dose marking keeps its
existing in-memory behavior. Medications and the default target source their
existing demo data from `fixtures/` in both modes. Mock Trends uses a separate
illustrative dataset and does not track glucose edits; real Trends reads the
authenticated account's saved readings. Tag rename/archive, medication CRUD persistence, network
failure simulation, WebSockets, and push notifications are not implemented.
Time-display preferences retain their existing local device storage behavior.

## Local Android development on Linux

`npx expo prebuild` generates the native `android/` and `ios/` projects; it does
not install Android Studio, the Android SDK, or `adb`. Prebuild may clear and
regenerate those native directories, so avoid rerunning it if you have manual
native edits you need to keep. To build and launch on an Android emulator with
`npx expo run:android`:

1. Install Android Studio and open **More Actions → SDK Manager**.
2. Under **SDK Platforms**, install **Android 16 (API 36)**. Under **SDK Tools**,
   install **Android SDK Platform-Tools**, **Android SDK Build-Tools**,
   **Android Emulator**, and **Android SDK Command-line Tools (latest)**.
3. Copy the **Android SDK Location** shown in SDK Manager. The common Linux
   location is `$HOME/Android/Sdk`.
4. Add these lines to `~/.bashrc`, replacing the SDK path if yours differs:

   ```bash
   export ANDROID_HOME="$HOME/Android/Sdk"
   export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin"
   ```

5. Reload the shell and verify that `adb` is found:

   ```bash
   source ~/.bashrc
   adb version
   adb devices
   ```

6. In Android Studio's **Device Manager**, create and start an emulator, then
   run `npx expo run:android` from this directory.

The local Android build also requires Java 17; check it with `java -version`.
Expo's setup guide covers the Android Studio and SDK configuration in more
detail: [Set up your environment](https://docs.expo.dev/get-started/set-up-your-environment/).

If you only need to run JavaScript changes, you can use `npx expo start` and
open the project in Expo Go on a physical Android device, where supported. A
physical device must use a backend address reachable over your LAN; its
`localhost` refers to the device itself. The current Compose setup binds the
backend to host loopback, so it needs a deliberate network configuration for
physical-device access.

## Expo Go on a physical phone

Connect your phone and computer to the same Wi-Fi. On a phone, `localhost` and
`127.0.0.1` refer to the phone itself, so the API URL must use your computer's
Wi-Fi IPv4 address instead. Docker's default configuration accepts API connections
only from the computer; it also needs the local override below.

1. Find your computer's Wi-Fi IPv4 address in its network settings. On macOS,
   `ipconfig getifaddr en0` usually shows it; use the active Wi-Fi interface if
  yours differs. On Linux, run `ip -4 addr` and use the address listed under
  your Wi-Fi interface.
   The following examples use `192.168.1.173`; replace **every**
   occurrence with your own address.

2. Create or update `mobile/.env.local`:

   ```dotenv
   EXPO_PUBLIC_API_BASE_URL=http://192.168.1.173:8000
   ```

3. Create `.env.phone.compose.yaml` in the project root:

   ```yaml
   services:
     web:
       environment:
         DJANGO_ALLOWED_HOSTS: localhost,127.0.0.1,web,192.168.1.173
       ports:
         - "192.168.1.173:8000:8000"
   ```

   This adds a Wi-Fi binding while retaining the base configuration's localhost
   binding. Both local files are ignored by Git; each developer creates their
   own. The database remains internal to Docker.

4. With Docker running, start the backend from the project root using both files:

   ```bash
   docker compose -f compose.yaml -f .env.phone.compose.yaml up -d
   ```

   For first-time backend setup and migrations, follow [server setup](../server/README.md).
   Use both `-f` options for subsequent phone-development backend restarts too.

5. Open `http://192.168.1.173:8000/health/ready` in your phone's browser. It should
   return `{"status":"ok"}`. This confirms that the phone can reach the API and
   its database readiness check succeeds.

6. Stop any running Expo process with Ctrl+C, then restart from `mobile/`:

   ```bash
   npx expo start --lan --clear
   ```

   Scan the QR code using Expo Go on Android, or the Camera app on iPhone to open
   Expo Go. Restart Expo and fully reload the app after changing `.env.local`.

If the health URL does not open on the phone, check the shared Wi-Fi connection,
VPN, firewall, guest-network device isolation, and local-network permission for
Expo Go where applicable. An Expo tunnel only tunnels Metro, not this separate
API. If your computer's Wi-Fi address changes, update both local files, rerun
the Docker command, and restart Expo. If `API_HOST_PORT` differs from `8000`, use
that host port in the API URL, health URL, and override's published port (the
container port remains `8000`).

Useful checks:

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e:build
npm run test:e2e
```

## Architecture

VeriWell uses a feature-based layered architecture. Code dependencies flow in one
direction only:

```text
app routes → screen composition → feature components/hooks → services → api
```

The direction is intentional. UI code can be replaced without changing business
rules, business rules can be tested without React, and data sources can change
without spreading storage or network details through the app.

### Directory responsibilities

```text
app/                         Expo Router route files only
components/                  Shared, generic presentational components
constants/                   Shared theme and constants
utils/                       Shared framework-agnostic utilities
types/                       Shared types, when a type is not feature-specific
providers/                   Application-wide infrastructure such as the account query cache
features/<feature>/
  components/                Feature UI components and screen compositions
  hooks/                     Feature state, providers, and UI-facing hooks
  services/                  Feature business rules and orchestration
  schemas/                   Feature Zod schemas and input validation (some features use schema/)
  api/                       Feature data sources and typed data access
  types.ts                   Feature-owned types
```

Screen-composition features such as `features/today/`, `features/history/`, and
`features/trends/` own the layout of a
cross-domain screen. Their components may compose public components and hooks
from domain features, but they must not import feature services or APIs and
must not contain domain business rules. Domain-specific UI and logic remain in
their owning feature.

### Layer rules

- `app/` files are route declarations. They keep the path required by Expo
  Router, compose a feature screen, and pass route parameters when needed. They
  do not contain storage calls, business rules, screen state, or large JSX
  trees.
- `components/` and feature components render from props. They do not fetch
  data, access storage, or implement domain decisions. Shared components used
  by multiple features belong in the root `components/` directory; components
  used by one feature stay with that feature.
- `hooks/` owns React state and connects UI to services. Providers are hooks
  layer infrastructure and expose a public `use<Feature>()` interface. Hooks
  do not access AsyncStorage, fixtures, HTTP clients, or other data sources
  directly.
- `services/` contains pure, framework-independent business logic and
  orchestration such as conversion, validation, scheduling, formatting, and
  mapping. Services do not import React. When data is needed, they call typed
  functions from the feature's `api/` layer.
- `schemas/` (or `schema/` in existing features) contains feature-owned Zod
  schemas, input validation, and validation error mapping. Hooks and services
  call these validators; components receive
  errors and callbacks from hooks. Schemas may reuse pure service helpers and
  shared utilities, but do not import React, navigation, UI, or data sources.
- `api/` is the only layer that touches data sources. It contains repositories,
  mock data, fixtures, and HTTP clients. Keep its public functions
  typed so a mock backend can be replaced without changing hooks or components.
- Dependencies must point downward. Do not import sideways between feature
  layers or upward from services and APIs into hooks, components, or routes.
  A screen-composition feature is the explicit exception for composing public
  feature components and hooks; it still cannot reach into feature services or
  APIs. Shared code should be promoted to the appropriate root directory rather
  than creating a cross-feature dependency.

These boundaries are enforced by ESLint in `eslint.config.cjs`. The lint rules
reject imports from forbidden layers, cross-feature imports, and React or
navigation imports from services and APIs. `npm run lint` checks app, components,
features, hooks, shared source, primitive type contracts, and the custom lint
rules. Do not bypass the rule by reaching through another layer. Design-system
guardrails and their legacy allowlist are documented in
[the design-system guide](../docs/design-system.md#use-the-guardrails).

### Styling

The app uses NativeWind 4 with Tailwind CSS 3 for component styling. The
NativeWind theme mirrors the existing values in `constants/theme.ts` through
`tailwind.config.cjs`; keep those color, spacing, and radius tokens aligned
when changing the visual system. Prefer `className` utilities for static
styles. Inline `style` values remain appropriate for runtime geometry,
progress widths, chart positions, and other values that cannot be known at
build time.

### Icons

Use only the project's own SVG assets (in `assets/`, including `assets/icons/`)
or icons from the installed `phosphor-react-native` package. Reuse an existing
project SVG when one fits the action; otherwise use a matching Phosphor icon.
Do not introduce other icon libraries, emoji icons, Unicode glyphs as UI icons,
or downloaded icon sets. Render SVG assets through the project's existing SVG
setup and follow the [design-system guide](../docs/design-system.md) for icon
size/color tokens, styling, touch targets, and accessible control labels.

### Adding a feature or screen

Expo Router files in `app/` are thin route wrappers. Feature components render
UI, hooks own screen state/actions, services own domain transformations, and
API adapters own transport/persistence. Feature types live beside those layers.
Screen-composition features such as Today combine other features' public
components and hooks without reaching into their services or APIs.

Conversion, dose, schedule and validation rules stay in their owning domain.
Changing composition or persistence does not change those rules or the values
presented to users.

### Why these boundaries matter

- **Safety:** health-related calculations and validation have one identifiable
  home in services, reducing accidental duplication or UI-specific variants.
- **Testability:** services can be tested with plain inputs and typed API fakes,
  without rendering React Native components or configuring navigation.
- **Replaceable data sources:** mock data, AsyncStorage, and backend
  clients are isolated in `api/`, so changing persistence does not require a
  screen rewrite.
- **Predictable UI:** components stay focused on presentation, while hooks
  provide view-ready values and handlers.
- **Navigation stability:** route paths remain controlled by the `app/` file
  structure while implementation details live in features.

Before submitting a change, run:

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e:build
npm run test:e2e
```

### Integration tests

From `mobile/`, run only the integration tests:

```bash
npm run test:jest -- integration
```

`npm test` also includes these tests in the full Jest suite. See
[integration test scope](integration/README.md) for details. The authenticated
glucose tests use real services, API clients and Zod schemas with mocked HTTP and
token storage; they do not require Django or PostgreSQL.

### End-to-end tests (Maestro)

From `mobile/`, build and run the configured Android tests:

```bash
npm run test:e2e:build
npm run test:e2e
```

The runner builds the real Android app, starts an isolated Django/PostgreSQL
stack and dedicated emulator, and runs each Maestro flow three times with a
fresh seed. Run it locally before opening or updating a PR; it is excluded from
automatic CI for now. E2E is separate from `npm test`. See [E2E setup and commands](e2e/README.md)
for the SDK/JDK/Maestro prerequisites, environment file, reset guards and artifacts.

## System scope

The mobile app combines an authenticated glucose flow with local prototype features. Registration, session restoration, token rotation, glucose submission and paginated read-only server history use the Django API. English is bundled; enabled non-English languages use the translation backend and validated public-resource cache.

`features/meals/` provides validated transport, services, schemas and account-scoped query hooks for the meal API. Meal screens and image recognition are absent. Medication and other prototype UI do not imply corresponding backend resources. Demo mode keeps its local behavior separate from authenticated server state.

[System documentation](../docs/README.md) links the [authentication patterns](../docs/mobile-api-auth.md), [localisation architecture](../docs/i18n-architecture.md) and [meal data layer](../docs/meal-logging/client.md).

## Meal logging

Open **Home → Health areas → Meal**, or choose Meal from the central Add action.
`app/meals/add.tsx` composes `features/meals/components/MealScreen.tsx` in the
authenticated root stack, alongside glucose entry. The flow opens above the tabs
and returns to its originating screen on exit; direct entry falls back to Today.

- `components/` renders the Figma-based log, search, portion, photo review,
  summary, saved-meal list, and compact dialogs using shared primitives/tokens.
- `hooks/useMealFlow.ts` owns screen transitions, controlled input drafts,
  asynchronous loading/errors, photo suggestions, disclosures, and selections.
- `services/` handles portion conversion, illustrative nutrient totals,
  metadata normalization, ingredient updates, reviewed photo merging, custom
  foods, symptom changes, draft/saved-meal operations, and data-layer orchestration. `schema/` validates
  meal names, positive portions (up to 10,000 g), and local date/time inputs.
- The live meal data layer is documented in [Mobile meal flow](../docs/meal-logging/client.md).
  Camera/gallery capture uses ImagePicker through `api/mealPhotos.ts`, the photo
  service and `useMealPhoto`. It returns a temporary local preview in both modes.
  Photos are not uploaded or attached to saved meals; live ingredient entry is
  manual. Mock mode separately offers fixed, explicitly labelled demo analysis.
- Editable meal dialogs use keyboard avoidance inside the modal, bounded scrolling,
  and the shared dialog radius so their fields and actions can remain reachable.

On Log meal, Add a photo and Log manually require a meal name. Pressing either
with an empty name scrolls to and focuses the name field, with an error beside
its label.

Manual ingredient search opens with three rice examples from `fixtures/meals.ts`:
Brown rice, cooked; White rice, cooked; and Basmati rice, cooked. Searching
filters the full fixture catalog; clearing the query restores these examples.
Add opens a portion editor with grams/servings, a cooking-method picker, and
scaled demo nutrients. Confirmed ingredients can be edited or removed before
review. The initial meal stays empty until ingredients are confirmed.

Meal logging supports fixture-backed saves and edits in **mock mode**, using the
same pattern as `features/glucose/api/mockGlucoseEntriesApi.ts`. Run
`npm run start:mock`. The feature API module initializes account-scoped
JavaScript memory from copies of `fixtures/meals.ts`; no backend, file writer,
additional transport adapter, or Metro middleware is needed.

Save meal validates and stores meal details, confirmed food/ingredient snapshots,
portions, cooking methods, notes, and symptoms in this in-memory mock repository.
The blue text-only Edit action opens an existing record; Save changes retains
its ID and original measurement/saved timestamps and updates updatedAt. Use this
meal creates a new ID and clears notes and symptoms from the prior occasion.
Saved meals can be searched by meal name or ingredient, ignoring case. Each
saved card places Edit, Use, and a red trash icon together at the top right.
Deletion requires confirmation, and Cancel keeps the meal. Confirmed deletions
update only the current account’s in-memory mock records and reset on reload.
Recent meal cards place a transparent blue Use text action at the right of the
meal details, with an accessible label naming the meal. Tapping a
recent meal’s name or date opens its read-only summary; Use starts a new meal
from that entry.
Calorie-display preferences are separate from meal records and account-scoped.

Unsaved inputs are discarded when leaving the meal flow or switching tabs.
Cancelling an edit leaves the saved record unchanged. Saved mock meals and
preferences survive navigation but reset on a full JavaScript reload/app restart.
Fixture source files stay unchanged. There are no device-storage or real API
writes; outside mock mode saving stays disabled and existing real APIs are
unchanged. Tests reset mock state between cases.

Supported portion units are grams and a food-specific serving when a fixture
defines its weight. Unit switching retains the underlying grams. Custom foods
have unknown nutrients; summary totals then show unavailable rather than
presenting partial totals as complete. Macro proportions are by grams, not
calories. Meal composition includes a Show kcal toggle and displays enabled
calories above the macro bar. Calories remain hidden until enabled there or in Nutrition display preferences;
both controls share the same preference. Unknown ingredient nutrients make the
energy estimate unavailable. These values come from illustrative fixtures, not a food service.

No clinical GI algorithm is implemented. Only the exact 150 g brown rice,
100 g chicken, 50 g avocado demo recipe displays the fixed **Moderate · Demo**
example; other meals show GI unavailable. The information icon opens a short
explanation, with backdrop, Close, and native-back dismissal. The separate
Advanced section starts expanded in Meal summary and shows only selected
symptoms, or No symptoms when none are selected, without the optional-selection
hint. The ingredient editor starts collapsed and keeps all 12 selectable symptom
buttons and the selection hint. Folding it preserves selections.

New UI strings use `today:meal.*`. Finnish, Swedish, and German additions are
English placeholders pending translation, consistent with English fallback;
only English is bundled. No backend translation release is registered here.

Focused checks from `mobile/`:

```bash
npm run test:jest -- --runTestsByPath features/meals/services/meals.test.ts features/meals/hooks/useMealFlow.test.tsx
```

The Figma reference is [the meal logging flow](https://www.figma.com/design/n5ly2Sy9SuIqFSY4kYBArJ/Interactive-Prototype?node-id=61464-13967).
The existing app navigation and documented shared primitives take precedence
over simplified navigation and fixed geometry shown in the design.

Camera capture requires `expo-image-picker` and `expo-file-system`. The existing
Android manifest declares CAMERA and excludes RECORD_AUDIO; the ImagePicker plugin
and `assets/locales/{en,fi,sv,de}.json` configure native iOS permission copy. Rebuild
custom native apps after permission/plugin changes (`npm run android`, or
`npm run ios -- --device` on a Mac with Xcode and an iPhone). Do not regenerate
committed native projects with `prebuild --clean` to apply this change. Expo Go can
exercise capture, but verify Veriwell's own permission copy in a native build.

Retake photo on mock Confirm meal and Review photo results opens a choice dialog.
New photo & re-analyse starts fresh demo review only after successful replacement.
Retake photo only keeps the current description and ingredient edits. Cancellation
preserves the prior image and edits. The actual photo stays local and temporary;
Continue to ingredients uses manual catalogue search. Leaving the meal flow or
saving releases app-owned photo copies. See the focused client document for
cleanup and Android process-restart limits.

Camera checks should cover allow/deny/blocked permission, Settings return, capture
cancellation, gallery selection, replacement/removal, leaving during capture,
Android activity recreation, and image layout at small widths/enlarged text.
The iOS simulator cannot verify physical camera capture; use an iPhone for that.
Camera preview itself needs no backend; live ingredient search and saving still
use the existing authenticated meal API. Camera tests mock device access:

```bash
npm run test:jest -- --runTestsByPath features/meals/api/mealPhotos.test.ts features/meals/api/mealPhotoFiles.test.ts features/meals/hooks/useMealPhoto.test.tsx features/meals/components/PhotoMeal.test.tsx
```

Saved-meal details opened from Review → History provide Edit and Delete meal.
Edits use the existing revision-aware editor and return to the updated summary.
Deletion requires confirmation, keeps the detail open on failure, and returns to
History after success. The Log another meal action is removed from saved details
and save confirmations.

## History

Review → History combines glucose readings and saved meals into a timeline grouped
by local calendar date. All includes both sources; Glucose and Meals filter them
independently. The date menu supports Today, Yesterday, 7/30 days and validated
custom ranges of up to 100 calendar days. Apply commits custom dates; Cancel
preserves the previous filters.

`features/history/hooks/useReviewHistory.ts` composes the glucose and meal public
hooks. Meal queries send the selected date bounds to the API and use its cursors;
glucose keeps its existing account history and paging. Load more fetches the
remaining pages for the selected categories. An unfinished load or failed source
does not appear as an empty history, and each source has a retry action. Entering
Review refreshes meals; meal mutations invalidate the same account query keys.

Meal rows read saved carbohydrate snapshots, preserving partial, missing and zero
values, and open `/meals/[id]` for the saved summary. Reading rows retain their
detail links. The same composition works with `npm run start:mock`, using the
account-scoped meal store without HTTP. Date filtering/grouping remains in the
history feature; it does not access feature APIs or repositories directly.

## Trends

Review → Trends displays the authenticated account's glucose readings in real
mode and an illustrative dataset in mock mode. Its UI lives in `features/trends/`:

- `components/` renders the date selector, interactive scatter plot, summary
  statistics, context averages, and recording activity using the existing theme.
- `hooks/` owns date drafts, display unit, point selection, responsive chart size,
  and source selection through glucose's public `useGlucoseRange` hook.
- `services/trends.ts` calculates date boundaries, normalized statistics,
  context averages, recording days, and chart geometry without React.
  `services/trendsScale.ts` calculates padded, outward-rounded unit-specific display
  bounds; `services/trendsComparison.ts` compares adjacent calendar-day periods.
- `schema/` contains Zod validation for measurements and custom dates.
- `api/mockTrends.ts` exposes the illustrative fixture dataset only in mock mode.
- Tests are colocated with the components, services, and schemas they cover.

Real Trends requests the selected period and its preceding comparison period
using the existing glucose API's `from`, `to`, and cursor parameters. The glucose
range service follows every page before publishing data, independently of the
loaded History pages. Loading and retry states prevent an incomplete response
from appearing as empty or partial statistics. Future readings are excluded.
Account-scoped queries refresh on entering Trends and after glucose writes;
unfinished reads are cancelled when their range or account changes. A signed-out
session does not fall back to sample readings. `npm run start:mock` keeps the
illustrative chart without making HTTP requests.

All calculations use local calendar boundaries. Ranges include Last 7 days
(default), Last 14, Last 30, Last 90, and Custom range. Custom dates use
DD-MM-YYYY, reject future or reversed dates, and allow at most 100 inclusive
days. Apply commits the draft; Cancel keeps the applied dates.

Each scatter point represents an individual reading at its actual timestamp;
there are no connecting lines or hardcoded clinical bands. Tap a point for its
value, local date/time, and context; tap it again to dismiss. Selecting another point
switches the tooltip. Background taps and range changes dismiss it, and removed
IDs are cleared. Arrow controls allow selection of overlapping readings.
All summaries use the same filtered records and exclude invalid data. The overall
average includes every context, while Glucose by Context shows only populated
Fasting, Before meal, After meal, and Bedtime rows. Compact comparison-status
labels expose provisional limitations through a tappable information disclosure.

The scale includes every visible reading, pads the recorded range, clamps its lower
bound to zero, and rounds outward to readable unit-specific steps. The caption
shows the actual bounds. Range-dependent scale changes show a three-second notice.

The average header uses a large readout and period counts. An information icon
next to “Limited comparison” reveals one short, highest-priority explanation
only when tapped. Tap the icon again, tap outside the compact dialog, use Close,
or use the system back action to dismiss.

The preceding comparison period has the same number of local calendar days, with
exclusive end boundaries; elapsed hours may differ across DST. Both periods use
the same validation and unit conversion. Fewer than three readings in either
period suppresses the higher/lower indicator; three or more across at least two
days in each period allows a preliminary comparison. One-day periods keep their
averages and counts visible without a change indicator. Five readings across three days in each period and a similar context
mix allows a more prominent numerical difference. Any context share differing by
more than 20 percentage points flags a context-mix difference. The same threshold
on six-hour local time buckets flags broad recording-time differences. Counts,
context-mix differences, or timing differences trigger one neutral comparability
message. These are provisional UX heuristics, not clinical standards, and do not
verify meal intervals. Neither decreases nor increases are assigned clinical
meaning or success/error colors.

Glucose by Context shows period comparisons by default. The “Compare with previous
period” circular check control can hide comparison details. Rows place the context
name on the left and the current value, smaller unit label and neutral direction
indicator on the right. The rounded context card has a heading information icon
at the right edge, compact “Previous: average · count” details and subtle row
dividers. Compact rows use token-based vertical spacing,
with current counts and explicit previous averages/reading counts in the left
column. “No previous data” appears when that context has no previous readings.
Previous values remain visible even when sparse data suppresses a change arrow.
One shared, secondary limited-data note sits below the rows when comparison
limitations apply; individual rows do not repeat warning labels. The note
disappears when comparisons are switched off. The heading information button
reveals general guidance on demand, describing recorded averages rather than
overall glucose control. Its compact dialog is dismissed by tapping outside, the
icon, or Close. Overall glucose warning priority
and all comparison calculations remain unchanged.
Each primary context independently uses its own readings, averages and
distinct recording days in both periods; total glucose counts never qualify a
context row. No readings in either period makes that comparison unavailable;
1–2 readings in either period shows averages/counts without a change indicator;
3+ in both allows a preliminary difference across at least two days each. Five
or more across at least three days each allows a prominent neutral difference.
Five readings concentrated on fewer days remain preliminary; one-day data shows
only the values and an explanation. Counts/timing warnings apply within each
context. Contexts recorded only in the previous period remain visible when
comparison is enabled. The overall average continues to include all contexts.
Unit conversion reuses the established glucose conversion helper and rounds only
for presentation. Trends uses the same saved display-unit preference as Settings;
changing units in Settings updates Trends without changing stored readings.
Trends has no separate unit selector.

The screen labels its values as example data. It does not access authenticated
history, trigger requests, or change existing backend integration. Review uses
the existing History route; Reports remains unavailable and bottom tabs stay as
they are. Charts use the installed `react-native-svg`; icons use existing Phosphor
icons. Run the DOM interaction regression with:

```bash
npm run test:jest -- --preset jest-expo/web --runTestsByPath features/trends/components/GlucoseScatterPlot.web.test.tsx
```

## Glucose targets and settings

`npm test` runs Jest through `npm run test:jest`. Use the
Node version pinned in `.node-version` (`26.11.1`).

- The app opens directly to Home. There is no registration or first-use setup flow.
- The optional target editor displays a supplied suggested range. The current `demoGlucoseRecommendation`
  in `features/glucose/api/mockGlucoseSettings.ts` is sample data (70–180 mg/dL), not a
  personalized recommendation or recommendation algorithm.
- Users can accept the suggestion or edit the lower/upper values under
  Care → Glucose target → Target range. Targets must be positive, finite, and
  ordered. The editor preserves exact underlying boundaries when unchanged
  rounded display fields are saved.
- `GlucoseProvider` saves unit, target, recommendation ID, target source,
  and update timestamp in AsyncStorage. Previous unit-only
  preferences migrate automatically. Local mode starts with no measurements;
  API mode loads the signed-in user's saved records. Synthetic readings live only
  in `test-utils/glucoseFixtures.ts` for tests.
- The saved target controls Home's status, chart guides, and today's percentage
  of manual readings in range. Targets are stored in mg/dL and converted to the
  preferred unit for display. The chart shows the latest six readings.
- Settings are currently local to this installation, not an authenticated account.
- Glucose measurement CRUD is currently local state. The backend boundary is defined
  in `features/glucose/api/glucoseMeasurements.ts` and scopes every operation to an
  identified `userId`; the eventual SSO/login implementation can supply that identity.
- Jest unit and component tests are colocated with the implementation as `*.test.ts` or `*.test.tsx`; Maestro flows live separately in `e2e/maestro/`.

### Backend integration points

`GlucoseProvider` accepts these optional props:

```tsx
<GlucoseProvider
  recommendation={glucoseTargetSuggestion}
  saveSettingsToBackend={saveGlucoseSettings}
>
  {children}
</GlucoseProvider>
```

`recommendation` has `{ id, target: { low, high, unit: "mg/dL" }, isDemo }`.
This supplies the optional suggestion in Care; the frontend contains no clinical
personalization logic. Saved user targets take precedence
on later launches. Keep the recommendation object stable while the provider is
mounted.

`saveSettingsToBackend` is a typed async callback (`GlucoseSettingsBackend`).
The default app has no connected glucose-settings endpoint. The repository
first persists locally,
then passes the complete snapshot to that callback. With no callback, no network
request occurs and Care shows “Saved on this device. Backend not connected.”

The callback receives the local settings snapshot, rather than an HTTP contract:

```json
{
  "version": 1,
  "preferredUnit": "mmol/L",
  "target": { "low": 90, "high": 126, "unit": "mg/dL" },
  "targetSource": "user",
  "recommendationId": "prototype-default-v1",
  "updatedAt": "2026-10-15T10:00:00.000Z"
}
```

Backend errors retain local settings and expose a retry action. Writes are
serialized and previously saved settings replay on launch when a callback is
connected. These settings are installation-local: there is no account-scoped
server load, HTTP validation contract or cross-device conflict handling for this
callback. Sync behavior is tested with an injected fake service; no live
glucose-settings endpoint exists.

Manual verification: open the app root to reach Home, open the target editor in
Care, try an invalid range, save a custom range, check Home, switch units, and reload. In a custom
native development build, rebuild after adding the AsyncStorage dependency.

## Glucose record decisions

- Unit scope: retain both `mmol/L` and `mg/dL`. The saved preference is global
  to this installation and controls Today/Home, History, and charts. Add's unit
  selector defaults to that preference but changes only the current reading. The detail editor uses the saved
  preference with a read-only unit label and an equivalent value underneath. Each reading retains its entered value and unit;
  changing a display preference does not rewrite stored readings. Conversion
  stays in the glucose service and rounds only for presentation.
- `context` is required. Current choices are `fasting`, `before_meal`,
  `after_meal`, `bedtime`, `exercise`, and `other`; these supersede the PDF
  choices following the updated screen request. Meal-specific contexts have been
  removed; readings use the general before/after meal values. Only the legacy
  aliases `random` and `before_sleep` remain readable and map to Other and Bedtime
  when editing. Add requires an explicit selection.
- Notes are optional, trimmed, and cleared when saved blank. Manual entry sets
  `source: "manual"`; the model also supports `"device"` for future imports.
  Editing cannot change the source or original record ID.
- `measuredAt` is the time the reading was taken. `createdAt` and `updatedAt`
  record when the app created/changed the record. These are UTC ISO timestamps;
  forms and details display local time. Editing other fields preserves the exact
  measurement timestamp. Synthetic timestamps are limited to test fixtures.
- Add and Edit require whole numbers for mg/dL and accept at most one decimal
  place for mmol/L, with a dot or comma separator. Saving an unchanged value in
  Edit preserves the original stored precision and unit.
  Blank, zero, negative, exponent, hexadecimal, malformed, and overflowing values
  are rejected. Dates use DD-MM-YYYY and must be real local calendar dates with
  valid times, no later than now. Shared service validation at the state boundary
  uses `schemas/glucoseMeasurement.ts` to check prepared values, metadata, and
  timestamps; Add and Edit share form schema
  validation and show field errors on blur or Save.
- Target-range status is informational and never prevents saving. The PDF's
  example 1–35 mmol/L range is not an approved hard limit; no clinical upper/lower
  bounds beyond positive finite values are enforced. Clinical limits and any
  associated warning copy still need product/clinical agreement.
- The Add form now submits through the glucose submission service when the local
  API URL is configured. The service resolves reusable tag names to server tag
  IDs, creates the measurement, and only adds it to the app state after the API
  returns its authoritative ID and timestamps. Without an API URL, Add remains
  in local demo mode. API mode loads real paginated history and shows saved
  records read-only until server edit/delete operations are connected.

### Registration, sign-in, and glucose API submission

Copy `mobile/.env.example` to `mobile/.env.local`, set the backend URL, and
restart Expo. The app provides registration and sign-in routes. Registration
creates the profile, then signs in with the submitted credentials. Email
ownership verification is deferred; `server/accounts/serializers.py` carries a
`TODO(auth)` for revisiting it. Backend password rules and email validation are
shown as form errors.

Password reset is deferred and tracked by `TODO(auth)` in
`server/accounts/urls.py`; email verification and password reset are also on the
[authentication reference](../docs/mobile-api-auth.md).

Auth follows the same feature layers as glucose:

- `components/AuthScreen.tsx` renders fields and hook state.
- `hooks/useAuthForm.ts` owns field values, pending state, and displayed errors.
- `hooks/AuthProvider.tsx` exposes the account and session actions to the UI.
- `services/authSession.ts` coordinates login, token rotation, and logout.
- `api/authApi.ts` owns HTTP requests and validates payloads with `schemas/authApi.ts`.
- `api/refreshTokenStore.ts` accesses native secure storage; Expo selects
  `refreshTokenStore.web.ts` for the browser's memory-only adapter.

The root stack uses protected routes to select login or Today from session state.
Form and logout actions do not issue competing redirects. Expired refresh
credentials clear the profile and return to login. Logout immediately invalidates
the session; late refresh, profile and login responses cannot restore it. Token
storage writes are serialized so logout clears pending credential writes.

Registration requires matching email and password confirmation fields. These are
validated in the form hook and are never included in the API request. Login has a
Show/Hide password button; passwords are hidden initially and after submission.
Email ownership verification and password reset remain TODOs.

The app keeps access tokens in memory and stores the rotating refresh token in
iOS Keychain or Android Keystore through Expo SecureStore. Expo web uses memory
only and requires sign-in after a page reload. A `401` can trigger one refresh
and one replay; network failures and timeouts are not retried. Sign out revokes
the refresh token when reachable and clears the local token regardless.

The root Compose file publishes the API at
`127.0.0.1:${API_HOST_PORT:-8000}`; the root `.env.example` sets
`API_HOST_PORT=8000`. Use `http://127.0.0.1:8000` for web or iOS simulator
when it reaches the host machine. Android emulator commonly needs
`http://10.0.2.2:8000`. Compose currently binds the published port to loopback,
so a physical device needs the override described in
[Expo Go on a physical phone](#expo-go-on-a-physical-phone).
For Expo web on a different localhost origin, the backend CORS allowlist must
include that exact origin via `CORS_ALLOWED_ORIGINS`. For a physical device,
configure a reachable development-machine address and expose the Compose port
deliberately; loopback-only publication is not reachable over Wi-Fi.

### Server state with TanStack Query

- `providers/AppQueryProvider.tsx` creates an in-memory query client per account.
  Changing accounts or signing out disposes the old client and cancels reads.
  No query cache is persisted to disk; credentials stay in the auth session.
- TanStack belongs in `hooks/`. Services and API clients remain independent of
  React Query. Form schemas still validate before submission.
- Add uses `useMutation` for pending/error state, with retries disabled and no
  offline queue. A rejected JWT may still trigger the existing single refresh
  and replay after `401`. Network failures and timeouts never replay a POST.
  There is no idempotency key yet: if a save times out, check history before
  submitting it again.
- `useGlucoseHistory` uses an account-scoped infinite query. It loads 50 entries
  initially and fetches another page only when **Load older readings** is pressed.
  Pages use the server cursor; repeated IDs are deduplicated for display.
  Dashboard percentages cover the loaded readings, not an exhaustive daily
  dataset or continuously measured time in range.
  Initial loading, refresh failures, empty results, and loading more have distinct
  UI states. Queries are fresh for 30 seconds, stale reads refresh on app focus,
  and failed reads require an explicit refresh rather than automatic retries.
- The history service resolves referenced tag names through paginated catalog
  reads, including archived tags. It stops once the needed names are found and
  reports missing references rather than dropping associations silently.
- Successful submissions update cached history and invalidate it for a fresh
  server read. A failed refetch retains the successful record and exposes a
  history error; it does not retry the write. Returned canonical glucose values
  retain their three-place precision until display formatting.
- API records have a read-only detail view. Direct links to older records require
  loading their history page first; individual record fetching, server edits,
  deletion, and server tag management are not connected in the mobile UI. Demo
  mode retains the local editor.

These choices follow [TanStack's React Native guidance](https://tanstack.com/query/latest/docs/framework/react/react-native)
and [query invalidation guidance](https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation).

### Glucose detail layout (demo editor)

- Tapping a glucose reading in Today or Review → History opens a modal review.
  The same detail cards are read-only until Edit measurement is pressed. Delete
  uses the existing confirmation; device readings remain read-only. The top-right
  close action dismisses the popup. Only the detail
  editor and Add share the same context, When, tags, and collapsible notes
  layout. Shared theme tokens remain unchanged.
- The edit reading underline stays visible while unfocused and turns red for
  invalid input. The main value uses the saved display unit. The smaller equivalent value uses
  the other unit, marked approximate because display formatting rounds it.
  The unit dropdown keeps the entered number unchanged and changes the unit for
  this reading only, without changing the saved display preference. Saving without changing the value or unit preserves
  the original stored value and unit.
- `trend` is optional and suggested by the server when connected; users can override it: `soaring_high`,
  `relatively_high`, `about_same`, `relatively_low`, or `soaring_down`. It is never
  calculated by the frontend. The server can compare an earlier reading from
  the same local day. Tapping a selected trend clears it as a user override.
- `tags` are optional text labels separate from context. Suggested tags are
  Insulin, Medication, Sick, Stressed, Alcohol, Hypoglycemia, and Hyperglycemia.
  Users can select several, search, create, rename, and delete unused labels in the tag popup. Blank labels are removed and
  duplicates are merged without regard to case. Tags do not infer diagnoses or
  medication administration.
- Notes begin collapsed, including for records with notes. The row indicates
  whether a note exists. Folding notes preserves their draft text; Discard closes
  the editor without saving any draft changes.

### Server trend suggestions and date/time pickers

The optional `GlucoseProvider` prop `suggestTrendFromBackend` accepts an authenticated
API adapter with the `GlucoseTrendBackend` signature from
`features/glucose/api/glucoseMeasurements.ts`. It is not wired to a live server.
No frontend threshold or fake automatic suggestion is used when it is absent.

The request contains `{ measurementId, value, unit, measuredAt, dayStartAt,
timeZone }`. “Within a day” currently means the measurement's local calendar day,
not a rolling 24 hours. `dayStartAt` is that local midnight expressed in UTC;
`timeZone` is the installation's IANA timezone. The server should use the latest
suitable earlier reading at or after that boundary, exclude `measurementId`,
normalize units, and apply its own agreed trend thresholds. Return
`{ trend: null }` when no comparison is available, otherwise return
`{ trend, comparedMeasurementId, comparedMeasuredAt }`. The frontend rejects
comparisons outside the window, against the same record, or at/after the reading.

The editor asks for the suggestion using the current draft value/date/time.
A returned suggestion fills the selection unless the user has overridden it.
Late/stale responses cannot overwrite a manual choice or a newer draft request.
`trendSource` records `server` or `user`; a user-cleared trend is also a deliberate
override. “Use server suggestion” removes that override. Suggestion failures and
missing comparison data leave manual selection available and do not block saving.
Backend calculation, thresholds, authentication and transport still need connecting.

Date and time remain manually editable. Phosphor icons inside each input open
local popup controls, without adding a package. The calendar supports month
navigation, leap years and disables future dates. The clock supports hour/minute
selection in 24-hour format and exact one-minute adjustments; there are no AM/PM
controls. The stored time is 24-hour.
Clock changes apply only after “Use time”; closing the popup discards its draft.
Normal validation still rejects future measurement times on save.

### Add glucose layout

Add places its unit dropdown to the right of the value input. It starts with
this installation's saved preferred unit. Selecting a unit keeps the entered number unchanged
without updating the saved display preference.
Saving the reading also leaves the preference unchanged. The context tiles, calendar/clock
pickers inside the When card, searchable multi-select tags, and initially folded
notes match the detail editor. Context selection is required and is not
preselected. Notes and tags are optional and are saved with the new reading.

Date fields on Add and the detail editor show a persistent `DD-MM-YYYY` hint below
the input, so the format remains visible when a date is already filled in.

### Glucose form architecture

- `components/AddGlucoseScreen.tsx` and `components/GlucoseDetailsScreen.tsx`
  compose the UI from their form hooks. They contain no form state, persistence,
  payload preparation, or save/delete orchestration.
- `components/GlucoseFormFields.tsx` renders the shared context, When, tags,
  notes, and picker composition from controlled values and callbacks. Existing
  classes and the screens' distinct When wrapping behavior are preserved.
- `hooks/useAddGlucoseForm.ts` and `hooks/useEditGlucoseForm.ts` connect draft
  state, services, navigation, and the measurement provider. The edit hook also
  connects server trend suggestions and delete confirmation.
- `hooks/useGlucoseFormFields.ts` owns shared field state and interaction handlers.
  `hooks/useGlucoseDateTimePickers.ts` and `hooks/useGlucoseUnitDropdown.ts` own
  picker/dropdown interaction state; their components render the controls.
- `services/glucoseForm.ts` owns draft initialization, unit conversion, payload
  preparation, tag toggling, and preservation of original measurement precision,
  timestamps, and legacy context values. Final record validation stays in the
  existing glucose service, which calls `schemas/glucoseMeasurement.ts`;
  data-source contracts stay in `api/`. `services/glucoseConversion.ts` contains
  the shared conversion helper used by services and schemas.
- `schemas/glucoseForm.ts` owns the shared Add/Edit Glucose Zod schema, draft validation,
  and field error mapping. Its validation tests live beside it. Form draft and
  error types live in `features/glucose/types.ts`.
- `GlucoseForms.test.tsx` clears mocked AsyncStorage before each test so unit
  preferences cannot leak between tests. The suite also passes with shuffled
  test order (`npm run test:jest -- --randomize --seed=1 --showSeed`).

The Other context uses Phosphor's `DotsThreeIcon`. Legacy `random` context values
are displayed as Other and map to its tile in the editor; saving unrelated
fields preserves the legacy stored value.

### Tag search popup

See more opens `components/GlucoseTagPicker.tsx` on both Add and Edit. All tags
appear initially; typing filters names without clearing selections. Icons use
Phosphor. `components/GlucoseTagDialog.tsx` renders the management steps inside
the popup. `hooks/useGlucoseTagPicker.ts` owns search, pending selections, dialogs,
and confirmation handlers. `schemas/glucoseTag.ts` owns Zod validation for required
tag names, allowed characters, and the 40-character limit. `services/glucoseTags.ts`
normalizes names before calling the schema and owns duplicate-name checks,
filtering, usage counting, rename, and guarded deletion rules.
The provider keeps tag identities and reading associations consistent in memory.

- Create opens a name-check confirmation with Save and Cancel. Save creates the
  tag and selects it. Names are trimmed, repeated spaces collapsed, limited to
  40 characters, and unique without regard to case.
- The pencil opens the name editor. Save changes opens a separate impact warning
  with the number of saved readings affected. Only Continue renames the tag,
  retaining its identity and updating matching local reading labels. Cancel
  returns to the editor with the draft name preserved.
- Trash blocks deletion when a saved local reading uses the tag. Unused tags
  require confirmation before removal. The rule is checked again on deletion.
- Done applies pending selections to the reading draft; the reading's Save
  commits those associations. Closing the popup cancels pending selections.
  Confirmed library actions remain applied even if the popup or reading closes.

The library and readings are frontend memory for this app session and reset on
restart. Counts cover loaded local glucose readings only. No API code or backend
connection is added for tag management.
