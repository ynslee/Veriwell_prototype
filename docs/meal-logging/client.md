# Mobile meal flow

The meal feature lives under `mobile/features/meals/`. The manual editor uses the same food catalogue, preview and saved-meal contracts in live and mock mode. The app's feature pattern is component → hook → service → API client.

Meal-flow UI translations belong to `meals.json` and use `meals:` keys. English
is bundled; Finnish, Swedish (`sv`) and German are delivered by the translation
backend. All four files share nested groups for shared actions, entry, form,
editor, search, ingredients, custom foods, portions, preparation, photos,
nutrition, symptoms, summary, history, saved confirmation and status/errors.
For example, fields use `meals:form.name.label`, preparation choices use
`meals:preparation.methods.boiled`, and macro labels use
`meals:nutrition.macros.carbs`. Today retains dashboard labels and daily dashboard
preferences. Meal names supplied by users and food catalogue names remain data,
separate from UI translations. Known symptom codes use translated UI labels when the vocabulary
does not provide a label in the selected language; supplied historical labels
and labels for additional vocabulary codes remain available as fallbacks.
The translation backend also needs the supported release-key manifest for the
current keys. A cached language bundle missing a newly bundled namespace or
nested group refreshes on startup without waiting for the usual revalidation
interval.

Meal entry opens at `/meals/add` in the authenticated root stack, like glucose
entry. Both the central Add chooser and Home's Meal action push this route above
the tabs. Internal Back moves through meal steps; exiting the first step returns
to the originating screen, with Today as the fallback for direct entry. The flow
owns its safe areas, including bottom clearance for the editor action. Screen
blur clears unfinished inputs. Saved summaries continue to use `/meals/[id]`.

| Layer | Responsibility |
| --- | --- |
| `components/` | Meal details, catalogue search, provider portion selection, summary, history, edit/reuse and delete confirmation. |
| `hooks/useAppMealBackend.ts` | Connects the authenticated account and API configuration; mock mode bypasses credentials and HTTP. |
| `hooks/useMealPhoto.ts` | Temporary image state, capture lifecycle, permission guidance and cancellation. |
| `hooks/useMealFlow.ts` | In-memory form/navigation state, confirmation, preview presentation, retained save keys and revision conflicts. |
| `hooks/useMeals.ts` | Account-scoped queries, cursors, mutations and invalidation. |
| `services/meals.ts` | Converts unfinished editor state to confirmed API inputs and snapshot-preserving edits. Reads nutrition summaries without calculating replacement totals. |
| `services/mealService.ts` | Live MealDataService operations, explicit mapping and account-lifetime credential leases; selects the mock adapter before constructing a transport. |
| `services/mockMealService.ts` | The same MealDataService interface over account-scoped, session-only sample records. |
| `api/mealPhotos.ts` / `mealPhotoFiles.native.ts` | System camera/gallery, permissions and app-owned temporary copies; no upload. |
| `api/mealApi.ts` | Authenticated HTTP, abort/timeout handling, one rejected-token refresh/replay, error envelopes, ETags, idempotency headers and runtime response validation. |
| `api/mealDtos.ts` | Snake_case wire declarations. Reserved image shapes do not imply installed endpoints. |
| `schemas/mealApi.ts` | Generated Zod schemas for the deterministic contract. |
| `schemas/mealEditor.ts` | Validation of editable names, quantities and local date/time fields. |
| `types.ts` | Canonical Food, Meal, confirmed MealDraft, decimal strings, source metadata and explicit nulls. |
| `editorTypes.ts` | Unfinished form state and ingredient selection, referring to canonical Food, PortionInput and saved Meal types. |

## Shared models and confirmation

There is one food model. Catalogue results and custom-food responses retain the API's immutable `sourceRecordId`, nutrient metadata and provider portion definitions. There is also one saved-meal model: history, view, edit and reuse read canonical `Meal` snapshots, including their nutrition and historical symptom labels. The editor does not flatten foods into separate macro fields or recreate saved meals in a separate UI schema.

Food catalogue labels use the app's selected language from `localizedNames`.
Finnish and Swedish use `fi` and `sv`; English, German and other languages use
`en`. Regional language codes resolve to their base language. Missing or blank
translations fall back to English, then the original name for records without
translations, including user-entered foods. Searches send only supported food
locales and keep each locale's cursor pages separate. Changing language also
updates an open portion editor and unsaved ingredient labels. Display naming
does not change source identities, nutrient values or historical saved snapshots.

The remaining editor draft represents unconfirmed fields, a local identity, a date/time being edited, optional selections and empty notes. `confirmedDraft` normalizes notes to null, maps symptom choices to codes, supplies the `other` meal type if needed, and validates the confirmed input through the generated contract. Symptom answers distinguish unanswered, explicitly none and reported. Choices come from the service vocabulary rather than hardcoded screen codes.

Provider portions prefill their original definition and multiplier. Selecting grams or millilitres can override the final total through `measuredOverride`; the selected provider default stays attached. The UI supports volume-based foods without inventing a density. Unit conversion in the editor is for amount display; canonical resolution and nutrient calculations come from preview/save.

Changing preparation opens catalogue search filtered by the requested method and
the selected provider. The user confirms the corresponding prepared food; names
are search suggestions, not automatic identity matches. Fineli processing codes
such as `BOIL` and `BOILDR` map to the editor's preparation vocabulary. Confirming
an entry replaces the food/source revision and refreshes the authoritative
portion and meal previews. The current total mass is preserved as the weight
consumed after preparation, with a measured portion rather than a definition ID
from the previous food. Extra oil or other ingredients must be logged separately
unless included in the chosen entry. Missing prepared variants leave the current
food and nutrition intact; no generic cooking multiplier is applied.

## Preview and saved values

Catalogue searches and previews wait for a 250 ms pause in typing. Previous preview values are hidden when their confirmed inputs no longer match the form. The summary displays the service's decimal nutrient totals, energy unit, completeness and GI state. Missing nutrients stay unavailable; the live editor has no alternative macro, energy or GI calculation.

Saved views display frozen nutrition. Metadata-only edits retain the existing summary and send `reuseSnapshot` for unchanged ingredients, allowing notes/name edits when the original food has been deleted. Opening an ingredient for editing requests its pinned catalogue record; an unavailable record remains visible as a saved snapshot and can be kept or removed/replaced. Reusing a meal creates a new eating occasion with new entry identities and clears symptoms/notes. New saves require usable source records.

## Writes, conflicts and account lifetime

`useMealBackend` creates an activated service lease for a mounted account. Cleanup deactivates it and advances the credential generation, so an old request cannot obtain credentials from a later activation. App composition keys the screen and `AppQueryProvider` by account. Reads accept AbortSignal; drafts and query data stay in memory and clear when the flow/account unmounts. There is no offline write queue.

The lease activates in a layout effect before child query effects run, including
when a parent supplies the backend to a meal screen. History failures appear
beside the recent/saved meal list. A failed refresh preserves cached meals and
uses a refresh-specific message; unrelated logging steps do not show a history
error banner.

Save retains one idempotency key per confirmed payload, including explicit retries after an uncertain response. Changing the payload starts a new key. Edits and deletes pass the current numeric revision, formatted as If-Match by transport. A conflict leaves the draft intact and offers an explicit reload that replaces unsaved edits. Saves, edits and deletes invalidate account meal queries and the account's Today query namespace. Automatic write retries are disabled.

History and food searches use server cursors and expose load-more actions. Saved-meal text filtering covers loaded pages and is labelled accordingly. Loading, partial catalogue results, missing sources and failed reads/writes have explicit UI states. The energy toggle updates nutrition display preferences with their revision and preserves other choices; it does not alter saved nutrient snapshots. Its optimistic update affects only the preferences query, leaves meal editing available, and rolls back on failure. It does not invalidate previews, history or catalogue results. Energy appears below the macro values so showing it keeps those values in place.

## Review timeline

Review composes `useAppMealBackend` and `useMealHistory` with the glucose public
hooks. The selected local date range is sent to the meal history endpoint; All
and Meals show the current saved revisions. Rows display frozen carbohydrate
totals, including partial/missing values, and open `/meals/[id]` for the saved
summary. Cursor pages are loaded explicitly and merged with glucose readings in
date/time order. Meal mutations invalidate the same account meal history queries,
so saves, edits and deletions update Review. Loading, failures and remaining pages
are distinguished from a genuinely empty filtered result.

## Runnable mock UI

Run `npm run start:mock` from `mobile/`. The normal mock identity opens the same screens without login, an API URL or backend. Even if an API URL is configured, the meal factory selects `createMockMealService` before creating authenticated transport.

`mobile/fixtures/meals.ts` supplies canonical sample foods and saved meals. `mobile/fixtures/mockMealStore.ts` owns the per-account in-memory stores shared with the Today summary; records and preferences survive screen remounts until a JavaScript reload. The mock service supports search/paging, previews, custom foods, saves with idempotency, revision checks, immutable saved snapshots, history, deletes, vocabulary and display preferences. Returned data is detached from the store.

Sample foods include Finnish, Swedish and English names and use the same display
fallback as the live catalogue. Mock search matches all supplied translations.

`api/mockMealCalculations.ts` supplies illustrative mock preview/snapshot values only, with explicit mock provenance and estimated values. It never supplies a GI estimate. It is not a production nutrition implementation. Live mode gets its authoritative calculations from the server.

Camera and gallery capture use `expo-image-picker` in both live and mock mode.
The photo entry opens the system picker only after a user action; it does not
request permission at startup. Camera denial exposes translated retry guidance,
with Open settings when the system cannot ask again. Image-only gallery selection
does not request broad library access. No microphone or gallery-save access is
requested. Native iOS permission copy lives in `mobile/assets/locales/` and is
applied at build time independently of the remote UI translations.

`api/mealPhotos.ts` owns device picker/permission access; the platform-specific
`mealPhotoFiles` adapter copies native selections into app-owned temporary cache.
`services/mealPhotos.ts` exposes those operations to `hooks/useMealPhoto.ts`.
The hook handles pending launches, denied/blocked/error states, cancellation,
replacement and cleanup. Only app-owned copies are deleted, never gallery
originals. Removing/replacing a photo, completing a save, or unmounting the flow
releases its copy; late results are discarded. Cleanup is best-effort, and SDK
picker originals and abrupt-process-exit remnants remain subject to OS cache
management. There is no device photo history or persisted photo draft.

`LocalMealPhoto` is editor-only state, not an API image ID. Capture cancellation
preserves the previous photo and meal edits. Android pending picker results from
a process restart are consumed but never silently attached to a fresh account or
draft: the user is asked to select a photo again. Back/cancel prevents an in-flight
result from updating another step. No health/photo data is logged.

Continue to ingredients opens the existing manual catalogue editor. In authenticated
mode, an explicit Upload photo action stores an independent account image through
the [image upload feature](../image-uploads.md). Saving the meal attaches the uploaded image ID, and saved-meal details load its protected content. Editing preserves image IDs; reusing a meal clears them. Live recognition remains unavailable and analysis-review arrays stay empty. Mock mode separately offers Try demo analysis,
which explicitly returns fixed sample ingredients without inspecting the photo.
Retake photo only preserves its description/ingredient edits; New photo & re-analyse
resets demo review only after a replacement succeeds. Neither option discards the
old photo on capture cancellation. Accepting sample ingredients still uses the same
confirmed manual preview/save path.

## Contract generation and verification

`python3 mobile/scripts/generate-meal-schemas.py` regenerates Zod schemas from `server/meals/contract.json`; `--check` verifies they are current. API/service/hook tests use injected transports. `mobile/integration/liveMealEditor.test.tsx` exercises editor confirmation through authenticated transport; `mockMealEditor.test.tsx` opens the actual login-free mock screen and saves/edits/remounts without HTTP. Compile-only tests reject raw editor drafts at the API boundary.

`mobile/scripts/check-meal-data-flow.ts` exercises the real client stack against an explicitly isolated local backend and refuses unrelated origins. See [verification and operations](operations.md).
