# Mobile authentication and API access

The Expo client uses Django's bearer-token identity API. Django's built-in User owns a one-to-one AccountProfile; its public UUID is the tenant identity used by health records. Clients never supply a user ID to assign ownership.

## Identity endpoints

| Method and path | Behavior |
| --- | --- |
| `POST /api/v1/auth/register/` | Validates and normalizes email/password/display name and creates a profile; it does not return tokens. |
| `POST /api/v1/auth/token/` | Exchanges email/password for a short-lived access token and rotating refresh token. |
| `POST /api/v1/auth/token/refresh/` | Revokes the supplied refresh token and returns its replacement plus a new access token. |
| `POST /api/v1/auth/logout/` | Authenticated refresh-token revocation. |
| `GET`, `PATCH /api/v1/me/` | Reads or changes the current profile's supported preferences. |

Registration in the app creates the profile and then signs in with the same credentials. Email and password confirmation fields are local form inputs; they are not sent to Django. Login errors do not disclose whether the email is registered. Email ownership verification, password reset and account export/erasure endpoints are not implemented.

## Feature boundaries

`features/auth/components/` renders hook state. `useAuthForm` owns fields and displayed errors; `AuthProvider` exposes the account and session actions. `services/authSession.ts` coordinates registration, sign-in, refresh, restoration and logout. `api/authApi.ts` performs HTTP and validates payloads through `schemas/authApi.ts`. Platform-specific `refreshTokenStore` adapters own credential storage.

The root navigator stays mounted while protected route groups follow session status. The index route selects login or Today after restoration; individual forms and logout actions do not compete with that navigation decision.

## Credential lifecycle

Access tokens remain in memory. Native refresh tokens use Expo SecureStore (iOS Keychain/Android Keystore). The web adapter is memory-only, so reloading the browser requires signing in again. Credentials are not environment variables, query-cache data or log content.

Startup restoration exchanges the stored refresh token before requesting the profile. Concurrent refresh callers share one operation. Expired/rejected refresh credentials invalidate the session; transient transport failures are distinguished from an invalid token. Session revisions prevent late sign-in, profile or refresh responses from restoring a session after logout. Storage writes are serialized so clearing credentials follows any pending write.

Logout invalidates the local session immediately, clears stored credentials and attempts server revocation when a refresh/access pair is available. Access tokens already issued remain valid until expiry, which is five minutes with the current settings.

## Authenticated data access

Feature API clients receive token access through dependency injection. A rejected authenticated request can refresh once and replay once. A timeout or network failure does not automatically replay a write: the server may have committed it before the response was lost.

Glucose creation has no idempotency contract; a timed-out save is an uncertain result. Meal creation requires an idempotency key, and callers retain the same key and exact payload when retrying an uncertain save. Meal edits use the returned revision ETag with `If-Match`.

`AppQueryProvider` creates an in-memory query client for the current account. Signing out or changing account cancels reads and disposes the old cache. Query keys also contain account identity. The meal backend's mounted credential lease prevents requests retained by an old account from refreshing with a later account's credentials. Neither feature has an offline write queue or persisted health query cache.

## Network configuration

`EXPO_PUBLIC_API_BASE_URL` is a public origin, without credentials. Same-machine web development uses `http://127.0.0.1:8000`; Android emulators commonly reach the host through `http://10.0.2.2:8000`. Physical devices require the reachable host address and the explicit port binding described in the [mobile setup](../mobile/README.md#expo-go-on-a-physical-phone).

Compose publishes the API on host loopback by default. Uvicorn's internal `0.0.0.0` binding is not a client URL. Django validates request hosts through `DJANGO_ALLOWED_HOSTS`. Expo web also requires its exact origin in `CORS_ALLOWED_ORIGINS`; native networking is independent of browser CORS.

The API uses bearer headers rather than browser session cookies. CORS permits Authorization, Content-Type, conditional-read headers, If-Match and Idempotency-Key, and exposes ETag. `/health/live` checks serving; `/health/ready` checks PostgreSQL reachability.

## Verification

Auth service/provider tests cover registration, token rotation, restoration, concurrent refresh, logout races and protected navigation. `mobile/integration/authenticatedGlucose.test.ts` connects the real client layers to synthetic transports. Backend tests cover identity validation, CORS and tenant boundaries; Postman collections exercise the HTTP contract against an isolated database. Device routing and platform secure storage require the actual Expo/native runtime.
