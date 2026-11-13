# Today overview

Today is a read-only dashboard over canonical glucose records and current saved meal revisions. The page keeps its existing glucose summary and adds a complete daily reading percentage, carbohydrate intake and a bounded mixed log. Activity and insulin intake have no connected source; those widgets show unavailable data. The page does not calculate insulin on board. Prototype insight/reminder cards are confined to mock mode.

## API and ownership

`GET /api/v1/today` requires bearer authentication. Its query accepts `timezone` (an IANA name), an optional pair of `glucose_low_mg_dl`/`glucose_high_mg_dl` bounds and a feed `limit` from 1 to 50 (default 10). Omitted timezone uses the account timezone. Without glucose bounds, reading count remains available and range metrics explicitly have an unset target.

The mobile app supplies its device timezone and current canonical glucose target. The target remains managed by the existing glucose settings flow; the Today endpoint does not silently persist it or infer a new range. Responses include the local calendar date, UTC day boundaries and calculation time. Boundaries follow timezone rules, including daylight-saving days. Events from earlier days, future timestamps and deleted meals are excluded.

The response has a `widgets` object keyed by stable IDs (`readings_in_range`, `activity`, `insulin_intake`, `carbohydrate_intake`) and a newest-first `recent_logs` array. Log entries are discriminated by `kind=glucose|meal` with stable resource IDs and event timestamps. The feed is limited independently of the daily aggregates. It does not paginate through glucose or meal history in the client to obtain totals.

RLS and explicit account filters apply to all health queries. Responses use `Cache-Control: private, no-store`; errors use the existing structured envelope. The summary has no write side effects. Existing glucose/meal APIs continue to own creation, edits, revisions and deletion.

## Widget calculations

Readings in range use an inclusive comparison against the supplied canonical mg/dL bounds. The percentage is the fraction of recorded readings, not continuous time in range. An empty day has zero recorded readings and no percentage.

Carbohydrate intake sums CHOAVL from each active meal's current frozen nutrient snapshot. Source catalogue changes do not recalculate history, and old meal revisions are not counted again. A deleted meal drops out. Only meals logged at or before the response's calculation time count as consumed.

Complete days expose total grams. Missing meal values produce an unknown total, a known subtotal, completeness and missing-meal count; the client shows a lower bound or unavailable value rather than filling unknown carbs with zero. Percent-of-limit is available only for a complete total and a set positive limit. Decimal strings and estimate flags are retained. The progress bar is visually capped at 100%; the intake value itself is never capped.

Activity and insulin widgets return `status=not_connected`. Medication prototype fixtures are not treated as persisted insulin records or a basis for active-insulin estimates.

## Daily carbohydrate limit

Care exposes an account-owned, user-entered daily upper limit in grams. It starts unset, accepts a positive decimal with up to two places and can be removed by saving an empty field. This is a user's setting, not a recommended default or a dose calculation.

`GET /api/v1/me/today-preferences` returns `daily_carbohydrate_limit_g` as a decimal string or null. PATCH replaces that field and rejects other properties. Updates use last-write-wins semantics for this single field, independently of glucose targets and meal nutrition display preferences. The nullable field and positive-value constraint live on AccountProfile; accounts migration `0003_daily_carbohydrate_limit` installs them. Runtime grants already permit the owned profile update.

## Client patterns

`features/today/api/` owns authenticated HTTP and device timezone reads. Responses are validated by `schemas/todayApi.ts`; services explicitly map wire fields and preserve decimal strings/nulls. Hooks own query, clock and form state. Mounted backend leases prevent old account work from refreshing with a later account's credentials. Query keys contain account, local day, timezone and glucose bounds; account changes dispose the application query cache.

Today refreshes on screen focus, foreground, local-day/zone changes and a one-minute polling interval. Limit changes invalidate the account's Today summary. Failed refreshes retain previously loaded values with an explicit error; initial failures show unavailable values. There is no offline write queue or automatic retry after an uncertain preference write.

`TodayMetrics` has a stable widget registry and accepts an ordered widget-ID list. The default list contains four widgets. This supports later visibility/order selection without adding a settings UI or persisted selection now. Meal log rows open `/meals/[id]`, which loads the owned saved meal by ID and displays its existing read-only summary, including frozen nutrition. This does not depend on the meal appearing in the first history page; failed or missing records show an error with retry/back actions. Back returns to Today. Glucose rows keep their detail action; the log header uses “See all” for the history action.

## Verification

Backend tests cover account isolation, null/invalid limits, current revision/source behavior, deletion, partial totals, future timestamps, calendar/DST boundaries, ordering precision and totals larger than one history page. Client tests cover response validation/mapping, refresh/retry policy, account transitions, setting edits, unavailable/partial values, stable widget selection and responsive layout. The meal Postman collection includes Today totals and preference checks using synthetic foods and the disposable API-test stack.

## Runnable mock UI

`npm run start:mock` uses the existing fixed mock identity and opens the UI without login or a running API. `features/today/api/mockTodayApi.ts` supplies the same service/query path as the live summary. Runtime meal samples come from `mobile/fixtures/meals.ts` through the account-scoped `mobile/fixtures/mockMealStore.ts`; the example daily carb limit lives in `mobile/fixtures/today.ts`. The summary reads the same frozen meal records as the editor, so saves, revisions and deletes update Today after query invalidation. Limits are account-scoped as well. Glucose totals and log rows read the shared session store used by the glucose demo, so adding, editing and deleting a demo reading changes Today as well.

The mock Care limit starts at the example fixture value and can be edited or cleared for the JS session. It never changes a real profile. Live accounts still start unset. Activity and insulin sources remain unavailable. `features/today/__fixtures__/today.ts` contains separate fixed test examples, not the runnable demo data.
