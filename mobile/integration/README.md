# Mobile integration tests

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
