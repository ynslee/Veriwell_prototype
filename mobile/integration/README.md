# Mobile integration tests

The RNTL screen flows live in `integration/flows/`. They render the actual Expo
route files, root layout, protected navigation, auth/session code, forms and
TanStack Query providers. Run them with a supported Node version (CI uses Node 26):

```sh
cd mobile
npm run test:integration
```

These flows also run as part of `npm test`. Jest's default suite continues to run
the existing service/component tests separately. Test setup explicitly selects
API mode, so an absent local API URL cannot silently select the demo stores.

MSW intercepts HTTP using fresh handlers/data per test and fails on unhandled
requests. Default responses are checked with the app's production Zod validators.
Native secure storage, device locale, safe areas, CSS and SVG assets have test
adapters; application providers, navigation and services remain real. OS storage
behavior itself requires device E2E tests. Pending-response gates and observable
UI assertions replace fixed sleeps. Query timers are tracked and disposed after
unmount so the runner exits without `forceExit`.

The new flows cover signup confirmation, login failure/retry, logout/account
switching, glucose validation and tagged submission, read error/retry, uncertain
glucose writes, and meal search/portion/review/save and explicit idempotent retry.

## Response contract check

`integration/contract/responseValidation.test.ts` validates actual JSON serialized
by Django/PostgreSQL through the same response schemas used by the mobile API
clients and MSW handlers. It also validates all shared MSW response fixtures. This
catches removed/renamed fields, incompatible types and client-schema changes that
the mocks have not adopted. It does not establish native networking or domain
calculation correctness; those are covered by device and backend tests.

Generate fresh synthetic responses from the current backend before validating.
From the repository root:

```sh
mkdir -p mobile/artifacts/contracts
docker compose --project-name veriwell-tests --env-file .env.test.example \
  -f compose.yaml -f compose.test.yaml -f compose.contract.yaml \
  run --build --rm web pytest tests/test_mobile_contract.py -q
cd mobile
npm run test:contract
```

The output contains synthetic account data and disposable test tokens; it is an
ignored, generated artifact, not a committed snapshot. The Compose overlay sets
`MOBILE_CONTRACT_OUTPUT`; host/CI capture runs can set that variable directly.
An absent artifact fails
the check. `MOBILE_CONTRACT_RESPONSES` can select another generated file.

CI captures responses during the full PostgreSQL suite and then runs the mobile
contract check on that fresh file. It also runs
`python mobile/scripts/generate-meal-schemas.py --check` to detect stale generated
meal schemas. No additional generated type system or live provider is required.

## Existing integration tests

Run from `mobile/`:

```sh
npm run test:jest -- integration
```

`authenticatedGlucose.test.ts` connects the real auth session, glucose API clients,
Zod schemas and glucose services. HTTP responses and token storage are replaced
with synthetic fixtures; no running backend or real credentials are required.

It covers login followed by tagged submission and history retrieval, session
restoration with rotated credentials, and network failure without write retries.
The restoration test simulates a new auth session, not a device restart or a
database persistence check.

These tests complement `authNavigation.test.tsx`, component and query hook tests,
and PostgreSQL-backed backend tests. They do not validate live networking, CORS,
secure storage on a device, or the deployed Django response contract. Verify those
separately with a real backend and the app.

`navigationSizing.test.tsx` checks tab selection, hidden routes, long presses,
label sizing, and safe-area ownership. It also checks that Add opens the chooser
before navigating to Glucose or Meal, and that the backdrop, Close button, and
native back action dismiss it without navigation. Renderer checks do not replace
native layout or device-back verification.
