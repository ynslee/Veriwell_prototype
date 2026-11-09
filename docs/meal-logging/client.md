# Mobile meal data layer

The meal feature lives under `mobile/features/meals/`. It contains transport, schemas, domain mapping, services and query hooks; it has no meal screens. The app's feature pattern is component → hook → service → API client.

| Layer | Responsibility |
| --- | --- |
| `api/mealApi.ts` | Authenticated HTTP, abort/timeout handling, one rejected-token refresh/replay, error envelopes, ETags, idempotency headers and runtime response validation. |
| `api/mealDtos.ts` | Snake_case wire declarations. Some declarations describe reserved image-related shapes; they are not transport methods or installed endpoints. |
| `schemas/mealApi.ts` | Generated Zod schemas for the deterministic contract. |
| `types.ts` | CamelCase domain types with Decimal strings, source metadata and explicit nulls. |
| `services/mealMapping.ts` | Explicit field mapping; opaque metadata keys are preserved. |
| `services/mealService.ts` | Implemented MealDataService operations and account-lifetime credential lease. |
| `hooks/useMeals.ts` | Account-scoped queries, pagination, mutations and invalidation. |

The service exposes food sources/components/search/detail/barcode, private custom foods, preview/save/history/revisions, symptoms and display preferences. Its operational `MealDataService` excludes the image/analysis methods retained in the broader type declarations. No provider credentials or direct Fineli requests enter the client.

## Query and account lifetime

`useMealBackend` creates an activated service lease for a mounted account. Cleanup deactivates it so old requests cannot refresh into a different account's session. Query keys begin with account identity; the app's `AppQueryProvider` creates and disposes query clients when accounts change. Reads accept AbortSignal. Health data is not persisted in a query cache or offline queue.

`useFoodSearch`, `useCustomFoods`, `useMealHistory` and `useMealRevisions` use infinite queries with server cursors. `useSavedMeal`, `useMealPreview`, `useMealSymptoms` and `useNutritionDisplayPreferences` expose account-scoped reads. Save/update/delete/preferences hooks invalidate that account's meal queries after success. Automatic query/mutation retries are disabled; previews are discarded when unused.

## Draft and write semantics

The consumer retains an in-memory draft with pinned source IDs and original portion choices. Provider serving values can prefill a defined portion; an editable total amount goes in `measuredOverride`, preserving the original definition. Canonical conversion and nutrient calculation belong to the server's preview/save path.

Save callers retain one idempotency key for one confirmed payload, including retries after an uncertain result. A changed payload requires a new key. Edits/deletes pass the current numeric revision, which transport formats as If-Match. Conflicts remain explicit rather than silently overwriting another edit.

API clients validate network JSON; TypeScript declarations alone are not validation. Services retain decimal strings, unavailable values and estimate flags rather than rounding or treating null as zero. Display preferences can format/hide frozen values without rewriting saved snapshots.

## Contract generation

`python3 mobile/scripts/generate-meal-schemas.py` regenerates Zod schemas from `server/meals/contract.json`; `--check` verifies they are current. API/service/hook tests use injected transports. `mobile/scripts/check-meal-data-flow.ts` exercises the real client stack against an explicitly isolated local backend and refuses unrelated origins. See [verification and operations](operations.md).
