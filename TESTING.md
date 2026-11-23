# Testing

Use Node 26 and `npm ci` in `mobile/`. Backend defaults: Docker Compose, Python
3.13, PostgreSQL 17. Use synthetic accounts and dedicated test databases only.

## Run each layer

| Layer | Command from repository root |
| --- | --- |
| Backend integration, migrations and RLS | `make test-backend` |
| Backend subset | `make test-backend PYTEST_ARGS='tests/test_auth_flows.py -q'` |
| Mobile service/component tests | `cd mobile && npm run test:jest` |
| Mobile screen integration (Jest/RNTL/MSW) | `cd mobile && npm run test:integration` |
| Fresh API response contracts | `make test-contract` |
| Entire mobile suite | `cd mobile && npm test` |
| Local Android app/API E2E before a PR | `cd mobile && npm run test:e2e` |

Backend uses `.env.test.example`, isolated project `veriwell-tests`, and the
non-superuser `veriwell_test` role. SQLite, RLS-bypassing roles and skipped
migrations are rejected. Stop with `make test-backend-stop` (volume retained).
With [Python dependencies and dedicated PostgreSQL configured](server/README.md), use
`make test-backend BACKEND_TEST_MODE=local`, as CI does.

`make test-contract` captures real responses into ignored
`mobile/artifacts/contracts/responses.json`, then validates them and MSW fixtures
with mobile production schemas. Missing captures fail. See
[integration details](mobile/integration/README.md).

E2E needs JDK 21, Android SDK/emulator with KVM, and Maestro 2.12.1. Install via
`bash mobile/scripts/install-maestro.sh`; set `MAESTRO_BIN` to the printed path,
plus `ANDROID_HOME` and `JAVA_HOME`. See [device setup](mobile/e2e/README.md).
The runner builds/boots the isolated stack and runs each top-level
`mobile/e2e/maestro/*.yaml` three times, failing immediately on errors. From
`mobile/`, use `npm run test:e2e -- --skip-build --flow signup` with an existing
runner-built APK. Reports live in `mobile/artifacts/e2e/`; stop the backend with
`npm run test:e2e:stop`.

Before opening or updating a PR, run `npm run test:e2e` locally and confirm all
four flows pass three times each, including their API persistence checks. Include
the command and result in the PR's validation notes. E2E is excluded from automatic
CI for now; a green CI result does not establish that these device checks passed.

## Add tests

- Backend: behavior-named `test_*.py` files in `server/tests/`; reuse factories,
  JWT login and DRF `APIClient`; assert persisted state and tenant isolation.
- Mobile integration: `*.test.tsx` under `mobile/integration/flows/`; render the
  real app with `test-utils/renderApp.tsx`. Add MSW handlers/fixtures under
  `test-utils/network/`. Use semantic UI selectors and explicit response gates.
- Contracts: update `server/tests/test_mobile_contract.py` and the mobile
  fixtures/response validators together. Check generated meal schemas with
  `python mobile/scripts/generate-meal-schemas.py --check`.
- E2E: add YAML under `mobile/e2e/maestro/`, helpers in a subdirectory, and durable
  API assertions in the runner's `verifyPersistence`. Use the runner's resets,
  accessibility labels and explicit waits; no sleeps or network mocks.

Run each new test before moving on. Report production bugs separately instead
of changing production code to make tests pass.

## Seed data

Pytest factories and MSW state are isolated per test. E2E uses
`.env.e2e.example` and project/database `veriwell-e2e`/`veriwell_e2e`. The guarded
`e2e_seed --reset --database-name veriwell_e2e` command clears user data before
each flow, retaining reference catalogues/migrations. It seeds `e2e@example.test`,
password from `E2E_ACCOUNT_PASSWORD`, `Morning walk`, and private `E2E oats`
(30 g carbohydrate/100 g), with no logs or remote providers. Reset requires the
exact database name, `APP_ENVIRONMENT=e2e`, `VERIWELL_E2E_ENABLED=1`, and schema
owner privileges. HTTP uses the restricted app role; Django restarts clear throttles.

## CI

[Test layers](.github/workflows/i18n-checks.yml) runs mobile static/unit/integration
checks and backend PostgreSQL/contract checks. Triggers: pull requests, pushes to
`main`/`internationalisation`, and manual dispatch. npm/pip dependencies are cached;
databases are fresh. Backend JUnit reports upload even on failure. **All test
layers** rejects failed, cancelled or skipped backend/mobile jobs; contracts are
part of the backend job. No secrets are required.

The [Android workflow](.github/workflows/e2e.yml) is manual diagnostics only and is
not called by the PR/push pipeline. Maestro flows, the seed/reset command and all
local E2E scripts remain in the repo.

## Known gaps and suggested next steps

- The native Jest preset retains four existing skips: two web-only tests and two
  for disabled trend editing. New integration and E2E flows have no skips.
- Hosted E2E is deferred. The glucose notes scrolling fix passed three independent
  local runs with API persistence checks; it has not been rerun on the hosted
  emulator. Run the local suite before a PR; green CI does not replace it.
- Android only; iOS and live nutrition-provider/device integrations remain gaps.
  Response contract samples do not establish exhaustive API conformance.
- E2E uses a debug APK and Metro. Add a release-build smoke check when signing
  and distribution are configured; debug runs do not validate release packaging.
- A repository admin should require **All test layers** for automated checks.
  Re-enable automatic E2E after resolving the hosted flow failures and verifying
  three consecutive passes per flow.
