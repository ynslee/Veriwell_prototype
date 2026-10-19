# Mobile API Authentication and Glucose Integration Plan

## Goal

Make the existing glucose submission flow work against the local Django API from
the intended Expo targets, with a real signed-in user's bearer token. Keep API
ownership enforced by Django; the mobile app never sends a `user_id` for a
health record.

## Current state

| Moving part | Current state |
| --- | --- |
| Django identity API | Registration, token obtain, rotating refresh, logout, and current-profile endpoints exist under `/api/v1/`. |
| Django CORS | Exact origins are configured through `CORS_ALLOWED_ORIGINS`; allowlist and preflight tests are included in the 29 passing backend tests reported by the developer. Native iOS/Android requests do not use browser CORS. |
| Compose API address | `web` listens on port 8000 and Compose publishes `127.0.0.1:${API_HOST_PORT:-8000}`. The root `.env.example` sets `API_HOST_PORT=8000`. |
| Glucose API client | Zod-validated API calls support a bearer-token provider, timeouts, tag lookup/creation, and entry creation. |
| Glucose submission | The Add form calls the service, disables duplicate taps while saving, and only updates its local state after a successful server response. |
| Mobile authentication | Registration, sign-in, secure native token storage, refresh, and logout are implemented. Web tokens remain in memory. Navigation and session lifecycle follow-ups remain below. |
| Glucose history | Account-scoped TanStack infinite queries load cursor-paginated history and resolve archived tag names. Saved records are read-only; server edit/delete are not connected. |

## How the parts need to line up

```text
Expo app origin and device network route
                 │
                 ├── Expo web: Django CORS allowlist is required
                 └── Native app: reachable API host/port is required
                              │
                              ▼
Mobile auth session ── supplies access token ──► Glucose API client
       ▲                                               │
       └──── rotating refresh token                    ▼
                                              glucose submission service
                                              resolve/create tag IDs
                                                       │
                                                       ▼
                                      Django validates JWT and owns the write
```

The API origin/network route and authentication are separate requirements. A
successful browser visit to `/api/docs/` confirms basic reachability, but it
does not prove that JavaScript requests from Expo web pass CORS or that glucose
requests carry a valid token.

## Implementation sequence

### 1. Confirm the development network path

- Keep the API base URL in `mobile/.env.local` as configuration, not a secret.
- For browser testing on the same development machine, use
  `http://127.0.0.1:8000` unless `API_HOST_PORT` is overridden.
- For an Android emulator, use the host-gateway address supported by that
  emulator (commonly `http://10.0.2.2:8000`). Confirm it against the running
  setup rather than reusing the browser's `127.0.0.1` address.
- Compose currently binds the published API port to host loopback. A physical
  device cannot reach that binding over Wi-Fi. If physical-device testing is
  needed, deliberately expose the port on a LAN interface, restrict access with
  the development machine's firewall, and add the corresponding host to
  Django's `ALLOWED_HOSTS`. Do not use `0.0.0.0` as the browser URL or add it as
  an allowed request host merely because Uvicorn binds to it.
- Verify `/health/live` and `/health/ready` from each target before debugging
  application requests.

**Acceptance:** the target can reach the health endpoint using its own network
address, and the API base URL does not contain credentials.

### 2. Enable browser CORS for Expo web

- Add and configure `django-cors-headers` for local web development.
- Allow only the actual Expo web origins in use, such as
  `http://localhost:8081` and `http://127.0.0.1:8081`; make the list
  environment-configurable because the dev-server port can change.
- Place CORS middleware before `CommonMiddleware` and allow the request headers
  the API uses, including `Authorization` and `Content-Type`.
- Do not enable credentialed cookie requests or wildcard origins for this
  bearer-token API. CORS is relevant to Expo web; it does not replace native
  networking or authentication.
- Add tests for an allowed origin, a rejected origin, and the browser's
  `OPTIONS` preflight for the glucose POST request.

**Acceptance:** an Expo web request from the configured origin passes preflight
and can reach a protected endpoint; an unlisted origin is not granted access.

### 3. Add a mobile authentication session

- Add registration and sign-in screens, with a clear way to switch between
  them. Registration is part of the required first-run flow, not a later
  optional feature.
- Add an auth API module and Zod schemas for the existing endpoints:
  - `POST /api/v1/auth/register/` accepts `{ email, password, displayName }`
    and returns the created profile with `201 Created`. The endpoint applies
    password validation, email syntax validation, and normalization;
    registration does not return tokens. Email ownership verification is not
    required for this MVP and is tracked as a later TODO in
    `server/accounts/serializers.py`.
  - `POST /api/v1/auth/token/` for email/password sign-in.
  - `POST /api/v1/auth/token/refresh/` to rotate the refresh token and obtain a
    new access token.
  - `POST /api/v1/auth/logout/` to revoke the refresh token.
- After successful registration, sign in with the same credentials to obtain
  the token pair; do not retain the password after that request. Show field
  errors for duplicate/invalid email, password-policy failures, and malformed
  profile input. Keep login failures generic as the backend does.
- Store the refresh token in platform-protected storage such as Expo SecureStore.
  Keep the short-lived access token in memory where practical. Never put either
  token in an `EXPO_PUBLIC_*` variable, logs, analytics, or error text.
- On app start, restore the session by refreshing the stored token. On logout,
  attempt server revocation and clear local credentials even if the server is
  unreachable.
- Coordinate refresh so concurrent requests share one refresh operation. If an
  API request receives `401`, refresh once and replay that request. Do not
  automatically replay a request after a timeout or network error: the server
  may already have committed a POST whose response was lost.
- Keep bearer authentication stateless; this flow does not use browser cookies,
  so CSRF tokens are not part of the API login flow.

**Acceptance:** a new user can register in the app, is signed in after successful
registration, and can sign in again later. The session survives app restarts,
refreshes an expired access token, and logs out. Duplicate-email,
password-validation, refresh-rotation, and invalid/expired-token cases are
tested. Credentials and health data never enter logs.

### 4. Connect the session to glucose submission

- Replace the development token provider with the session's `getAccessToken`
  function, keeping the existing dependency-injected API client.
- Remove `EXPO_PUBLIC_DEV_ACCESS_TOKEN` after the session provider is wired.
- Require a valid session before attempting tag or glucose writes. When there is
  no session, route to sign-in or show a clear sign-in state rather than silently
  switching to local demo storage.
- Preserve the current submission sequence: validate locally, resolve/create
  selected server tags, post the glucose entry, then update app state from the
  successful response. Keep the form draft on validation, authentication,
  network, or server errors.
- API mode loads authenticated history with TanStack Query and presents saved
  records read-only. Demo mode keeps local editing/deleting; do not make local
  edits appear to have been synchronized.

**Acceptance:** an authenticated submission creates one user-owned entry with
the selected context, timestamp, note, source, and tag associations. An
unauthenticated or failed submission does not add a pretend saved measurement.

### 5. Verify the end-to-end flow

- Backend tests: CORS allowlist/preflight, token obtain/refresh/logout, and
  existing user-isolation tests.
- Mobile unit tests: registration and auth request/response schemas,
  registration-to-sign-in transition, field errors, secure-session restoration,
  concurrent refresh, refresh failure, logout, and API `401` recovery.
- Existing glucose tests: request/response validation, tag resolution, form
  pending/error behavior, and no local state update before server success.
- Manual smoke test from Expo web and one native target: register a new user,
  sign out and sign in again, submit a reading with and without tags, confirm it
  in Swagger/API or Django admin,
  verify another user cannot access it, expire/refresh a token, and test an
  offline failure without losing the form draft.
- Use synthetic health data only during development and tests.

## Reliability decision to settle before enabling automatic retries

Glucose creation currently has no idempotency key. The client does not retry
network timeouts, because a timed-out POST may have succeeded on the server.
Before adding automatic retry or offline queueing, add an idempotency contract
and server-side uniqueness/response replay semantics. Until then, a timeout
should be presented as an uncertain result and must not trigger a blind repeat
submission.

## Deferred TODOs

- [ ] Add password reset: request a reset without revealing account existence,
  send an expiring single-use token, and validate the replacement password.
  Tracked by `TODO(auth)` in `server/accounts/urls.py`.
- [ ] Add email ownership verification (for example, a confirmation link) if it
  becomes a product requirement. Current registration validates email syntax
  and normalizes addresses but does not send confirmation messages.

## Follow-ups before completing the mobile flow

- [x] Keep the root navigator mounted while authentication redirects occur.
  Root `Stack.Protected` groups expose routes based on session status; the index
  route selects login or Today after restoration. Form and logout actions do not
  issue competing redirects.
- [x] Propagate expired refresh credentials to the provider and login screen.
- [x] Prevent an in-flight refresh from restoring credentials after logout.
- [x] Add focused provider/navigation and session lifecycle tests.
- [ ] Exercise registration, login, logout, and glucose submission from Expo web
  and one native target against the running backend.

The architecture review keeps HTTP and response validation in `api/`, token
storage in platform-specific API adapters, session coordination in `services/`,
and form/loading/error state in `hooks/`. Screens render hook state and invoke
hook actions. The follow-ups above are a separate implementation stage.

## Completion criteria

- Expo web requests pass a narrow development CORS policy.
- The intended native target can reach the API at its configured host address.
- The app obtains and refreshes credentials through the existing Django auth
  API, storing refresh credentials securely.
- Glucose submission uses the authenticated session and server-authoritative
  IDs/timestamps; failures do not create local success state.
- Automated checks and the documented manual smoke test pass. No scale or
  performance claim is made without measurements.
