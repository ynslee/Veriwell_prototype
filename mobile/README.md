# VeriWell Mobile

Phase 1 mobile prototype for VeriWell. This app is frontend-only and uses in-memory mock glucose measurements.

## Commands

```bash
cd mobile-2
npm install
npx expo start
```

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
features/<feature>/
  components/                Feature UI components and screen compositions
  hooks/                     Feature state, providers, and UI-facing hooks
  services/                  Feature business rules and orchestration
  api/                       Feature data sources and typed data access
  types.ts                   Feature-owned types
```

Screen-composition features such as `features/today/` own the layout of a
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
- `api/` is the only layer that touches data sources. It contains repositories,
  mock data, fixtures, and future HTTP clients. Keep its public functions
  typed so a mock backend can be replaced without changing hooks or components.
- Dependencies must point downward. Do not import sideways between feature
  layers or upward from services and APIs into hooks, components, or routes.
  A screen-composition feature is the explicit exception for composing public
  feature components and hooks; it still cannot reach into feature services or
  APIs. Shared code should be promoted to the appropriate root directory rather
  than creating a cross-feature dependency.

These boundaries are enforced by ESLint in `eslint.config.cjs`. The lint rules
reject imports from forbidden layers, cross-feature imports, and React or
navigation imports from services and APIs. Run `npm run lint` when adding or
moving code; do not bypass the rule by reaching through another layer.

### Styling

The app uses NativeWind 4 with Tailwind CSS 3 for component styling. The
NativeWind theme mirrors the existing values in `constants/theme.ts` through
`tailwind.config.cjs`; keep those color, spacing, and radius tokens aligned
when changing the visual system. Prefer `className` utilities for static
styles. Inline `style` values remain appropriate for runtime geometry,
progress widths, chart positions, and other values that cannot be known at
build time.

### Adding a feature or screen

1. Keep the Expo Router file in `app/` and make it a thin route wrapper.
2. Put feature-specific UI in `features/<feature>/components/`. For a
   cross-domain screen, put composition-only UI in a screen feature such as
   `features/today/components/` and keep domain UI in its owning feature.
3. Put screen state and event handlers in `features/<feature>/hooks/`.
4. Put domain decisions and transformations in
   `features/<feature>/services/`.
5. Put persistence, mock data, fixtures, and transport clients in
   `features/<feature>/api/`.
6. Keep feature types in `features/<feature>/types.ts` unless they are truly
   shared by multiple features.

For glucose and medication data, preserve existing conversion, dose, schedule,
and validation rules when moving or extending code. Structural changes should
not change those rules or the values presented to users.

### Why these boundaries matter

- **Safety:** health-related calculations and validation have one identifiable
  home in services, reducing accidental duplication or UI-specific variants.
- **Testability:** services can be tested with plain inputs and typed API fakes,
  without rendering React Native components or configuring navigation.
- **Replaceable data sources:** mock data, AsyncStorage, and future backend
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

## Phase Scope

Included:

- Expo + React Native + TypeScript
- Expo Router navigation
- Today, History, and Settings tabs
- Add Glucose screen
- Mock glucose data and in-memory state

Not included yet:

- Backend
- REST API
- Database
- Authentication
- Medication, habit, meal, activity, notification, HealthKit, Health Connect, or AI features


## Glucose targets and settings

`npm test` uses the built-in Node test runner and TypeScript stripping. Use the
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
  preferences migrate automatically. Measurements still reset to demo data.
- The saved target controls Home's status, chart guides, and today's percentage
  of manual readings in range. Targets are stored in mg/dL and converted to the
  preferred unit for display. The chart shows the latest six readings.
- Settings are currently local to this installation, not an authenticated account.
- Glucose measurement CRUD is currently local state. The backend boundary is defined
  in `features/glucose/api/glucoseMeasurements.ts` and scopes every operation to an
  identified `userId`; the eventual SSO/login implementation can supply that identity.
- Jest unit and component tests are colocated with the implementation as `*.test.ts` or `*.test.tsx`; Detox tests live separately in `e2e/**/*.e2e.js`.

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
Implement it in an API service once an endpoint and authentication exist; it must
reject on unsuccessful HTTP responses. The repository first persists locally,
then passes the complete snapshot to that callback. With no callback, no network
request occurs and Care shows “Saved on this device. Backend not connected.”

Example payload (proposed frontend contract, not an existing API):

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
connected. Before production backend integration, add authenticated account
scoping to local storage, load existing server settings at login, and agree on
server validation, recommendation logic, and conflict/version handling. Backend
sync is tested with an injected fake service; no live endpoint exists.

Manual verification: open the app root to reach Home, open the target editor in
Care, try an invalid range, save a custom range, check Home, switch units, and reload. In a custom
native development build, rebuild after adding the AsyncStorage dependency.
