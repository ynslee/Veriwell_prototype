# VeriWell Mobile

Phase 1 mobile prototype for VeriWell. This app is frontend-only and uses in-memory mock glucose measurements.

## Commands

```bash
cd mobile
fnm install
fnm use
npm ci
npx expo start
```

Useful checks:

```bash
npm run lint
npm run typecheck
npx expo-doctor
```

## Dependency baseline

Validated on October 15, 2026 with Node 24.15.0 and npm 12.2.0.
The `.node-version` file pins Node for fnm. Install npm 12.2.0 with
`npm install -g npm@12.2.0` if needed after switching Node versions.
Use `npm ci` to reproduce the committed lockfile; use `npm install` when
deliberately changing dependencies, and commit both package files.

The app uses the latest stable Expo release, SDK 57.0.29, with its supported
React Native 0.86.3, Router 57.0.27, Reanimated 4.5.1, and Worklets 0.10.1.
Update Expo packages together using `npx expo install --fix`, then run the
checks above. Avoid independently upgrading native dependencies to their
latest major versions. See the [Expo upgrade guide](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/).

### Remaining security advisories

The validated dependency tree reports **21 affected packages: 18 high and
3 moderate**. These counts include parent packages affected by the same
underlying advisory; they are not 21 independent security flaws.

- [`braces`](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm): nested-pattern denial of service, through Metro's file matching. The latest published version, 3.0.3, is affected.
- [`node-forge`](https://github.com/advisories/GHSA-86w9-cpqp-85rv): RSA signature verification issue in Expo CLI/code-signing dependencies. The latest published version, 1.4.0, is affected.
- [`decode-uri-component`](https://github.com/advisories/GHSA-vcc3-ghjq-m6fr): malformed-input denial of service, through Router's `query-string` dependency. The patched decoder 0.5.0 uses ESM, while this dependency chain uses CommonJS. A direct override needs further compatibility work; wait for a compatible Router update or a deliberate SDK upgrade. Treat this as potentially relevant to navigation input, beyond build tooling.

A scoped override upgrades only `xcode`'s UUID dependency to 11.1.1 to fix
[GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq).
Its CommonJS interface and Xcode project ID generation were checked. Remove
the override when `xcode` ships a compatible patched dependency.

Run `npm audit` periodically to check for upstream fixes. Do not run
`npm audit fix --force`: the current proposed fixes include downgrading Expo
to 44 and moving Router outside SDK 57's supported versions. The remaining
advisories are unresolved, not suppressed or declared harmless.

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

`npm test` uses the built-in Node test runner and TypeScript stripping (Node 22.18+).

- The app opens directly to Home. There is no registration or first-use setup flow.
- The optional target editor displays a supplied suggested range. The current `demoGlucoseRecommendation`
  in `features/glucose/settingsRepository.ts` is sample data (70–180 mg/dL), not a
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
