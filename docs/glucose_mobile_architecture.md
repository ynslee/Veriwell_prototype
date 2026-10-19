# Glucose feature implementation golden path

Keep the glucose feature organized under `features/glucose/`:

```text
features/glucose/
  components/   # UI and display
  hooks/        # React state and screen actions
  services/     # Feature operations and orchestration
  api/          # HTTP client functions and API adapter
  schemas/      # Zod schema definitions
```

A user action flows down through the layers:

```text
Component → Hook → Service → API client → Django API
```

The response flows back up:

```text
Django API → API client → Service → Hook → Component
```

## Responsibilities

- **Schemas (`schemas/`)** define data shapes and validation rules. Keep form input schemas separate from API request and response schemas because their formats and precision rules differ.
- **Components (`components/`)** collect and display information. They do not call the backend directly.
- **Hooks (`hooks/`)** connect the screen to feature operations. They use the form schema when submitting user input, then own React state such as loading, success, and error.
- **Services (`services/`)** coordinate a feature operation, such as creating or updating a glucose entry. They call API client functions and apply relevant feature rules. They do not own React loading state.
- **API client functions (`api/`)** make HTTP requests, validate received response bodies with the API response schemas, and translate transport errors into consistent application errors. They can also validate the request object before sending it.

## Glucose entry flow

1. The component collects the form values. The glucose value remains text while the user is entering it.
2. On submit, the hook validates the form values with the glucose form schema and shows field errors if needed.
3. The hook calls the glucose service with valid input.
4. The service prepares the API request and calls the API client.
5. The API client sends the request to Django and validates the response against the API response schema.
6. The service returns the result to the hook.
7. The hook updates loading, success, or error state, and the component displays it.

Client validation provides useful feedback and catches malformed data. The Django API remains authoritative for validation and data integrity.

## TanStack Query integration

TanStack Query lives in the hooks layer. `useAddGlucoseForm` uses a mutation
around the submission action exposed by `GlucoseProvider`; local validation
still runs before the mutation starts. TanStack supplies pending/error state.
A synchronous ref also blocks duplicate taps before React has re-rendered.

`useGlucoseHistory` uses an infinite query around the history service. The API
client validates each response page; the service maps records and resolves tag
names. The hook owns pagination and invalidates history after a successful
submission. Query keys include the account ID, and app composition mounts a
fresh query client when the account changes. Unmounting clears cached health
data and cancels reads. Late mutation results cannot populate a disposed cache.

Writes are neither retried nor queued automatically. There is no query cache
persistence. Authentication and token rotation remain in the auth service and
provider. Components receive loading/errors/actions through feature hooks and
do not import TanStack, API clients, or services directly.

## Glucose precision contract

The API request schema should accept submitted glucose values with up to two fractional digits. The response schema should allow canonical glucose values in mg/dL with up to three fractional digits. Keep the request and response schemas separate so the response schema does not accidentally limit the precision returned by the backend.

The API client can map backend field names to the mobile app's model where they differ, such as snake_case API fields to camelCase mobile fields.
