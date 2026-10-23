# Mobile design system

Phases 2 and 3 provide the foundation and guardrails. Phase 4 migrates screens in
separately reviewed batches; the first batch is described below.

## Start here

```tsx
import { Screen, Text, Stack, Grid } from "../components/ui";

export function ExampleScreen() {
  return (
    <Screen maxWidth="dashboard">
      <Stack gap="section">
        <Text variant="headline">Today</Text>
        <Grid cols={{ base: 1, md: 2, lg: 3 }} gap="lg">
          <MetricCard />
          <MetricCard />
          <MetricCard />
        </Grid>
      </Stack>
    </Screen>
  );
}
```

Use flex/wrapping first, fractions with max-width second, aspect ratios third.
Use breakpoint classes for genuine layout changes. NativeWind v4 supports parent
container queries, but the Tailwind container-query plugin is not installed here.
Use `useBreakpoint()` only for decisions that classes cannot express.

## Source and units

`mobile/constants/tokens.ts` owns values and literal TypeScript types. The existing
CommonJS Tailwind config reads it through Tailwind 3's TS config loader, converts
camelCase color names to kebab-case and dp numbers to explicit px. There is no
generated copy or new runtime dependency. `constants/theme.ts` re-exports the
original color, spacing and radius names for compatibility.

NativeWind interprets px as dp on native. Its native rem defaults to 14, while web
uses 16. Keep the existing rem setting: `text-base` does not preserve an explicit
16dp font. Named typography uses explicit sizes. Restart Expo after changing tokens
or config so the CSS compiler reloads them.

## Which class or primitive?

| Need | Use |
| --- | --- |
| Safe areas, scroll, bounded page | `<Screen maxWidth="reading">` |
| Form / dashboard page | `<Screen maxWidth="form">` / `maxWidth="dashboard"` |
| Bounded nested content | `<Container maxWidth="form">` |
| Bounded section with following space | `<Section>` |
| Vertical rhythm | `<Stack gap="lg">` |
| Horizontal content | `<Row gap="sm" wrap>`; text uses `flex-1 min-w-0` |
| Responsive columns | `<Grid cols={{ base: 1, md: 2, lg: 3 }}>` |
| Copy | `<Text variant="body" tone="muted">` |
| Touch control | `min-h-touch min-w-touch` (48dp) |
| Compact touch control | `min-h-touch-compact min-w-touch-compact` (44dp) |
| Button / input | `min-h-button` / `min-h-input` (52dp), allowing height to grow |
| Icon | `size-icon-md`, or SVG `size={sizing["icon-md"]}` |
| Avatar | `size-avatar-md rounded-full` |
| Page gutter without Screen | `px-screen-x md:px-xxl lg:px-3xl` |
| Card | `rounded-md border border-border bg-surface p-lg shadow-card` |
| Dialog | `w-full max-w-dialog rounded-dialog` inside safe, scrollable presentation |

Screen owns page gutters; nested containers do not add them again. Limits apply
to content inside gutters. Screen defaults to scrolling with a 720dp content
limit. `scroll={false}` fills available height for a list/pane. Use `edges` to avoid
duplicating safe areas supplied by navigation. For overlay navigation pass measured
clearance as `bottomOffset`, excluding safe area already handled by Screen.
Normal non-overlay navigation should not need that offset. Keyboard/scroll props
use `scrollViewProps`; forms can use an appropriate keyboard-avoiding parent.

Grid uses native flex wrapping. Column counts are integers 1–6; omitted breakpoints
inherit the previous count. Columns follow window width; cell widths follow the
actual parent width and token gap. An inner `onLayout` measurement excludes padding
on the outer Grid. This calculation is necessary because native flex cannot express
percentage-minus-gap. Keep child keys stable across resizes. For intrinsic-width
items that should wrap according to available space, use Row with `wrap`.

## Token tables

### Breakpoints and spacing

| Breakpoint | Minimum window width, dp |
| --- | ---: |
| base | 0 |
| sm | 360 |
| md | 600 |
| lg | 840 |
| xl | 1200 |

Compact is below 600, medium is 600–839, expanded is 840 and above; 1200 adds a
large-window refinement. These describe available window space, never hardware.
`sm` alone implies no phone layout change. Short landscape windows need scrolling.
`useBreakpoint()` subscribes through `useWindowDimensions`, exposing `breakpoint`,
`width`, `height`, `fontScale`, `isAtLeast(name)`, `isCompact`, `isMedium`,
`isExpanded`, and `isTablet` (compatibility alias for window width >=600).

| Spacing name | dp |
| --- | ---: |
| none | 0 |
| xs | 4 |
| sm | 8 |
| md, control-y | 12 |
| lg, gutter, control-x | 16 |
| xl, screen-x, section | 24 |
| xxl, 2xl | 32 |
| 3xl | 40 |
| 4xl | 48 |
| 5xl | 64 |

Examples: `p-lg`, `gap-sm`, `mb-section`, typed `gap="section"`. Screen gutters
are 24/32/40 at base/md/lg, preserving the existing phone gutter.

### Typography

| Variant | Size / line height, dp | Default weight |
| --- | --- | --- |
| caption | 12 / 17 | regular |
| small | 14 / 20 | regular |
| body | 15 / 22 | regular |
| body-lg | 16 / 24 | regular |
| label | 15 / 20 | bold |
| section-title | 18 / 24 | bold |
| title | 20 / 28 | bold |
| dialog-title | 22 / 28 | bold |
| page-title | 28 / 36 | extrabold |
| headline | 30 / 38 | black |
| metric | 44 / 48 | black |
| reading | 72 / 88 | extrabold |

Weights: regular 400, semibold 600, bold 700, extrabold 800, black 900. Text accepts
typed `variant`, `weight`, and tones `default`, `muted`, `primary`, `danger`, `inverse`.
Text applies size, line height and weight directly from the typed tokens; NativeWind
handles color and layout. Choose `variant` and `weight` instead of adding font-size
classes such as `text-lg`, which would conflict with the variant. Explicit native
`style` overrides remain supported. Dashboard values use `page-title` (28dp), and
the glucose summary value uses `metric` (44dp).
Typography does not enlarge automatically at md/lg. `allowFontScaling` defaults to
true. Prose is uncapped; `constrained` applies the approved 2× maximum for controls
and readouts. `maxFontSizeMultiplier` can override this. Inputs use native scaling
props and token utilities directly; Text does not wrap TextInput. Let copy wrap.

Migration candidates: 11/12/13 for captions, 17/18/19 for section headings, 26/27/28
for page titles. Retain 14/15/16 as separate roles. List phone visual differences
per migration batch instead of silently changing nearby values.

### Sizing, radii and shadows

| Family | Values, dp |
| --- | --- |
| icon-xs/sm/md/lg/xl/hero | 16 / 20 / 24 / 28 / 32 / 36 |
| avatar-sm/md/lg/xl | 32 / 40 / 48 / 64 |
| touch-compact / touch / button / input | 44 / 48 / 52 / 52 |
| progress-track | 6 |
| max-w-dialog-sm / dialog | 360 / 420 |
| max-w-form / reading / dashboard | 600 / 720 / 1120 |
| rounded-xs/sm/md/lg/xl/dialog | 4 / 6 / 8 / 12 / 20 / 24 |
| rounded-pill / rounded-full | legacy 999 / fully rounded |

Use `shadow-card`, `shadow-section`, `shadow-popover`, `shadow-navigation`,
`shadow-floating-action`. NativeWind compiles native shadows and derives Android
elevation from these values. The `shadows` export preserves existing boxShadow
strings for direct native styles where needed.

### Colors and state

| Role | Tailwind color names |
| --- | --- |
| Surfaces | background, surface, surface-muted |
| Copy and borders | text, muted (alias text-muted), border, disabled |
| Actions | primary, primary-pressed |
| Status | accent, danger, orange, purple |
| Mock | mock-surface, mock-border, mock-text |
| Placeholder | placeholder-surface, placeholder-border, placeholder-text |
| Glucose icon | glucose-icon, glucose-icon-surface |
| Shadow | shadow |

Use `bg-surface`, `text-muted`, `border-border`, etc. Existing colors are preserved;
glucose icon colors name existing literals. Values live in tokens.ts. Opacity tokens:
`mock=.72`, `placeholder=.52`, `placeholder-soft=.68`. The app remains light-only;
Tailwind's class dark-mode setting does not itself supply a dark palette.

## Six before/after examples

```tsx
// 1. Explicit 16dp copy stays 16dp.
<Text className="text-[16px] leading-[24px]">Copy</Text>
<Text variant="body-lg">Copy</Text>

// 2. Fixed icon button becomes a growing touch target.
<Pressable className="h-[48px] w-[48px]" />
<Pressable className="min-h-touch min-w-touch items-center justify-center" />

// 3. Card uses named radius and spacing.
<View className="rounded-[24px] p-[16px]" />
<View className="rounded-dialog p-lg" />

// 4. Rigid row becomes wrapping content.
<View className="flex-row gap-[12px]">{chips}</View>
<Row gap="md" wrap>{chips}</Row>

// 5. Full-width form gains a wide-window limit.
<ScrollView contentContainerClassName="px-xl">{form}</ScrollView>
<Screen maxWidth="form">{form}</Screen>

// 6. Three always-horizontal cards become intentional columns.
<View className="flex-row">{cards}</View>
<Grid cols={{ base: 1, md: 2, lg: 3 }} gap="lg">{cards}</Grid>
```

These illustrate later migration choices. Add missing tokens only after approval.
Retain necessary hairlines, asset geometry, calendar sevenths and plot calculations
with nearby explanatory comments rather than turning every number into a token.

## Validation and remaining phases

Check 320, 360, 412, 600, 840 and 1024dp, portrait/landscape, larger text, keyboards,
and repeated resizing. Include values just below breakpoint edges. Expo still locks
portrait; enabling rotation is a later reviewed change. Primitives do not detect a
physical hinge. Phase 4 is in progress. Batch 1 covers shared bounds and Today metrics; batch 2
covers the glucose summary and chart. Batch 3 adapts date/time fields and pickers.
Batch 4 covers glucose entry/details, targets, units, tags and shared form components.
Batch 5 covers History, its date dialog and timeline, and Care settings.
Other screens still need feature-level migration.

### Migration batch 1: shared bounds and Today metrics

- ScreenContainer keeps the existing safe areas, 24dp phone gutter and 118dp bottom
  clearance. Its content is centered and bounded at 720dp by default; callers can
  choose another approved limit. Gutters become 32dp at md and 40dp at lg.
- Today selects the 1120dp dashboard limit. Metrics use two columns below 600dp
  and three from 600dp. The third phone tile occupies the next row. This addresses
  the previous three cramped tiles without stretching the last tile.
- Metric labels/captions use the typed Text primitive. Values move from 27dp to
  the approved 28dp page-title; the unit moves from 13dp to 12dp caption. Named
  line heights may make cards taller. Text remains scalable and can wrap.
- The six-dp progress stroke was preserved; batch 2 replaces its temporary exception
  with the approved progress-track token. Colors, card padding,
  four-dp progress radius, shadow and progress percentages are preserved. The
  redundant 112dp minimum is removed so content determines card height.
- No new tokens were added in batch 1. The proposed `progress-track=6dp` was
  subsequently approved and is implemented in batch 2.
  Eleven arbitrary utility allowances are removed. The legacy 118dp clearance is
  explicitly explained and remains pending a coordinated navigation/safe-area batch.

Changed files: `mobile/components/ScreenContainer.tsx`,
`mobile/features/today/components/TodayScreen.tsx`,
`mobile/features/today/components/DashboardMetricTile.tsx`,
`mobile/features/today/components/TodayResponsive.test.tsx`,
`mobile/eslint/design-system-baseline.json`, and this guide.

Automated checks exercise cell sizing at the target widths and repeated resizing,
child identity, displayed metric data, progress fractions and screen compatibility.
They do not perform native text measurement or screenshot verification. Review the
two-column phone layout, new typography rhythm and bounded wide-screen content
on-device before treating this batch as visually approved.

### Migration batch 2: glucose summary and chart

- Adds the approved `sizing["progress-track"]=6` token (`h-progress-track`) and removes
  the dashboard's temporary six-dp exception. No additional tokens are proposed.
- Summary columns use flexible fraction bases instead of fixed minimum widths.
  The history arrow participates in the row rather than sitting outside it with a
  negative offset. The history press target remains at least 48dp tall.
- SVG draws the same latest six readings in time order, with the existing unit
  conversion, target range and status colors. Its original drawing coordinates
  and intrinsic 174dp cap are documented structural geometry. A proportional plot
  shrinks to fit its parent, keeps strokes readable and insets endpoint markers
  so their circles stay inside the SVG. SVG does not render any text.
- Native target labels reserve their measured width and height, including half
  a label of vertical padding. Their positions update from actual plot layout;
  label reservations also shrink when system text returns to a smaller size.
  Timestamp labels flow below the plot and wrap instead of overlapping it.
- Above the default system font scale, readout and chart stack. This uses the
  live fontScale from useBreakpoint because classes cannot express the condition.
  Readouts and chart labels retain scaling with the approved 2x cap; ordinary
  status text remains uncapped. The component stays mounted while resizing.

Phone differences for review: the arrow moves to the right of the chart, its shell
is 32dp rather than 36dp, and its glyph is 24dp rather than 22dp. The status dot is
8dp rather than 10dp. The primary value remains 44/48dp; target text changes 13 to
12dp and chart labels change 11 to 12dp. Named line heights and measured label
space can change card/plot height. The plot can shrink on narrow parents, and
large system text stacks the content vertically.

Changed files: `mobile/constants/tokens.ts`,
`mobile/features/today/components/DashboardMetricTile.tsx`,
`mobile/features/glucose/components/GlucoseSummaryCard.tsx`,
`mobile/features/glucose/components/GlucoseTrendChart.tsx`,
`mobile/features/glucose/components/GlucoseSummaryResponsive.test.tsx`,
`mobile/eslint/design-system-baseline.json`, and this guide.

The summary and chart drop 45 arbitrary utility allowances. Tests cover chronology,
status colors, endpoints, empty/single/equal-time records, unit changes, actual plot
measurements, label growth/shrinkage, live font-scale stacking, and history/retry/add
callbacks. Native visual verification is still required; renderer tests do not
measure native text clipping or exercise the SVG renderer on-device.

### Migration batch 3: date/time fields and pickers

- Calendar/clock dialogs use the existing 360dp dialog limit and 24dp radius inside
  a safe-area-aware ScrollView. Content stays centered when it fits and scrolls
  vertically when the available height is short. Backdrop, close and native back
  actions still cancel rather than commit the draft.
- The clock retains its 248-unit drawing space, two hour rings, minute sectors,
  and selection rules. Its outer box is a parent-bounded square capped at the
  original footprint. One transform scales the entire drawing. Touch handling
  normalizes measured page coordinates into that same logical space; measurements
  captured before reflow/unmount are discarded.
- The drawing geometry is shared with the picker utilities. No new theme tokens
  are introduced for clock coordinates or calendar sevenths.
- Date and time fields wrap from intrinsic input content using grow/shrink and
  max-width, in both Add and Details. They no longer depend on a 128dp minimum or
  the wrapWhen opt-in (retained as a deprecated compatibility prop).
- Form radii, input heights, typography and icon sizes use approved tokens. Tag
  and notes-toggle controls have a 44dp minimum height. Calendar cells and the
  clock's +/- controls also become at least 44dp tall. Fine-grained dial sectors
  remain part of the continuous gesture surface; they are not 44dp individual
  targets. Calendar columns remain sevenths and can be narrower than 44dp on
  compact windows. Verify these interactions on-device during accessibility review.

Phone differences: calendar rows grow from 40 to at least 44dp and +/- buttons from
32 to 44dp tall. Notes toggles grow from 32 to 44dp and quick tags from 40 to 44dp.
Picker headers may wrap with enlarged text; named line heights can increase dialog
height. 22dp glyphs become 24dp, 18dp glyphs become 20dp and 14dp glyphs become 16dp.
Former text-base stays 14dp on native; text-sm changes 12.25 to 12dp, while text-xs
changes 10.5 to 12dp. The clock retains its phone footprint where it fits and only
shrinks when its parent is narrower. Date/time fields can change from equal widths
to content-based widths, or stack when needed.

Three values remain explicitly explained until token approval: context minimum
height 80dp, context minimum width 76dp, and expanded notes minimum height 96dp.
Proposed tokens: **context-tile=80dp** for both minimum dimensions (normalizing width
76 to 80dp), and **notes-min=96dp**. Neither token is added in this batch.

Changed files: `mobile/features/glucose/components/GlucoseDateTimePickers.tsx`,
`mobile/features/glucose/components/GlucoseFormFields.tsx`,
`mobile/features/glucose/hooks/useGlucoseDateTimePickers.ts`,
`mobile/utils/datePicker.ts`, `mobile/utils/datePicker.test.ts`,
`mobile/features/glucose/components/GlucoseDateTimeResponsive.test.tsx`,
`mobile/eslint/design-system-baseline.json`, and this guide. The previously empty
`mobile/components/ScreenContainer.tsx` was also restored to its accepted version
so existing imports compile; no additional screen-container layout change is made.

This batch removes 50 arbitrary utility and six numeric-size allowances. Tests
exercise every minute and both hour rings at several face sizes, translated origins,
delayed measurement invalidation, selection/confirmation/cancellation and calendar
navigation. Existing form tests continue to check draft/save behavior. Automated
renderer tests do not simulate native flex/text measurement, scrolling or physical
SVG touch propagation. Native visual checks at the target widths, short heights,
large text and keyboard states remain required.

### Migration batch 4: glucose entry, targets and tag management

Components in this batch:

| Group | Components |
| --- | --- |
| Entry and details | AddGlucoseScreen, GlucoseDetailsScreen, RemoteGlucoseDetails |
| Target and units | GlucoseTargetScreen, GlucoseUnitDropdown, GlucoseUnitSelector |
| Tags | GlucoseTagPicker, GlucoseTagDialog |
| Shared | PrimaryButton, SectionCard, EmptyState |

- Entry, editable/read-only details and target screens select the approved 600dp
  form limit. The existing screen gutters and scroll/bottom clearance are retained.
- The entry value/unit row wraps from its content. The unit selector no longer
  reserves a fixed 116dp width. Its menu follows the actual trigger bottom plus
  an xs gap (`top-full mt-xs`), replacing the 56dp top offset so enlarged controls
  do not overlap their menus.
- Editable reading typography stays 72/88dp and weight 800, supplied directly from
  tokens to TextInput. The line box plus 12dp vertical padding replaces the 112dp
  minimum height. Other numeric inputs stay 18dp. Inputs retain system font scaling
  with the approved 2x control cap. Drafts and unit conversions are unchanged.
- Headers permit shrinking/wrapping around icons. Trend controls and save/discard
  actions can wrap, labels can grow vertically, and unit/target fields shrink inside
  their parent. Native flex handles resizing without additional window-size hooks.
- Tag selection and all confirmation states share a safe-area-aware, keyboard-aware
  card with the original 85% parent-height ceiling and existing 420dp width limit.
  The card fits its content below that ceiling; its outer ScrollView is inside the
  bounded card so the white surface cannot grow with the entire contents. Native
  parent-relative sizing follows keyboard/window changes. Long confirmations
  and footer actions remain in the scrollable content when height is short.
  The results list retains a separate scrolling viewport and enables nested scrolling
  on Android. Search, selection, create, rename, delete and back/cancel semantics
  remain unchanged.
- PrimaryButton uses the 52dp minimum and scalable, wrapping, centered labels.
  Disabled colors use the existing semantic tokens without competing color classes.
  Empty-state actions respect parent width; section titles use the Text primitive.

Phone differences for review: primary/delete button labels normalize 17 to 16dp;
SectionCard headings normalize 17 to 18dp. The editable detail heading changes 26
to 28dp, the missing-reading heading and suggested target range 24 to 22dp, and
read-only detail values 32 to 30dp. Existing 14dp native text-base stays 14dp;
text-sm becomes 12dp (previously 12.25) and text-xs becomes 12dp (previously 10.5).
Some 23/24dp paragraph line heights become 20dp for small text. Explicit typography
line heights and wrapping can otherwise make controls/cards taller. The detail icon
shell changes 46 to 48dp; glyphs normalize 26 to 28, 22 to 24, 21 to 20 and 18 to
20dp. Clear-search targets grow from 32 to 44dp wide. The reading input remains
72dp; the dashboard and summary numeric typography are unchanged by this batch.
Tag dialogs retain their original proportional height ceiling and scroll internally
when necessary.

No tokens are added. **Proposed: `tag-results-max=320dp`**, preserving the existing
results-list cap. That single arbitrary utility has an explained lint exception
pending approval; the outer dialog handles short-window overflow. The earlier
`context-tile=80dp` and `notes-min=96dp` proposals remain pending and unchanged.

Changed production files are the eleven components listed above under
`mobile/components/` and `mobile/features/glucose/components/`. Additional files:
`mobile/features/glucose/components/GlucoseEntryResponsive.test.tsx`,
`mobile/eslint/design-system-baseline.json`, and this guide.

The batch removes 87 legacy arbitrary-utility allowances. Existing form tests cover
validation, saves, conversions, tags and deletion. New renderer regressions cover
draft/menu preservation across the target widths, short windows and font scaling;
the native 72dp reading style; target validation/saving after resizing; and tag
rename/back/cancel actions inside the scrolling dialog. Renderer tests do not
measure native text/flex layout, keyboard avoidance or nested touch scrolling.
Native checks of these components at the target widths and short heights remain
required before declaring visual acceptance.

### Migration batch 5: History and Care

| Area | Changed components |
| --- | --- |
| Active History | `features/history/components/HistoryScreen.tsx`, `HistoryDateFilter.tsx` |
| Shared timeline | `features/glucose/components/GlucoseHistoryRow.tsx` |
| Care settings | `features/glucose/components/CareScreen.tsx`, `CareSettingsSection.tsx`, `CareSettingRows.tsx` (ToggleRow and DetailRow) |
| Older History | `features/glucose/components/HistoryScreen.tsx` |

All paths in the table are under `mobile/`. The active History route still points
to the history feature. The older glucose screen is currently unreferenced by app
routes; it now reuses GlucoseHistoryRow rather than maintaining a duplicate timeline.
Its refresh/load-more controls and View/Edit action labels are preserved.

- History and Care keep the existing 720dp content limit and phone gutters. The
  History tab strip follows the responsive gutters. Category touch controls become
  at least 44dp tall, with scalable labels and wrapping.
- Timestamps use their intrinsic width and tabular numerals instead of a 68dp
  column. The remaining timeline group has a fractional basis and can move below
  the timestamp when space is tight. Icon, value, context and navigation arrow stay
  together. Text can wrap; the connector uses StyleSheet.hairlineWidth.
- The timeline value remains 14dp and weight 900; timestamps stay 15dp. Numeric
  values and timestamps retain scaling with the approved 2x control/readout cap.
  The content minimum becomes the existing 64dp token instead of 62dp; including
  top row padding, the default minimum grows roughly 74 to 76dp. Content can grow.
- History date options and custom ranges use the approved 360dp dialog limit,
  a parent-relative 85% maximum height, safe areas and keyboard avoidance. The
  scroll view is inside the bounded card, matching the corrected tag dialog.
  Short dialogs stay content-sized; overflowing content scrolls internally.
  Custom range drafts, validation, Apply/Cancel and calendar handoff are unchanged.
- Care labels/statuses and icon/content/control groups can wrap and grow. The
  86dp minimum is deliberately preserved with explained exceptions pending token
  approval. Switch callbacks remain native Switch callbacks, with added hit slop.
  Retry sync has a 44dp minimum; sign-out retains its existing 48dp minimum.
- Shared Text supplies typography directly from tokens. Semantic surface, shadow
  and opacity tokens replace equivalent literals without changing their values.

Phone differences for review: Review headings change 27 to 28dp. Care captions and
row statuses change 13 to 12dp; 14dp labels/subtitles and the 30dp Settings heading
keep their sizes. The Care introduction's 23dp line height becomes 20dp. Date hint
text changes 10.5 to 12dp; error text changes 12.25 to 12dp. Timeline glyphs change
22 to 24dp, date glyphs 18 to 20dp and calendar buttons 22 to 24dp. Care row icon
shells change 42 to 40dp, and the setup icon shell changes 60 to 64dp. Intrinsic
timestamp widths shift timeline columns; category chips grow 36 to 44dp. The
older History date placeholder grows 38 to 44dp. Wrapping can increase row heights.
Dashboard values, glucose summary typography and the corrected tag modal are
unchanged by this batch.

No tokens are added. Proposed additions, pending review:

| Proposed token | Value | Current handling |
| --- | --- | --- |
| `tab-indicator` | 3dp | Existing stroke retained with a comment in both History screens |
| `setting-row-min` | 88dp | Existing 86dp minima retained; approval would normalize them upward by 2dp |
| `care-team` color | `#2FC3B4` | Existing teal literals retained for care-team and connections |
| `activity` color | `#2E90FA` | Existing blue literals retained for activity |

Earlier `context-tile=80dp`, `notes-min=96dp` and `tag-results-max=320dp` proposals
remain pending and unchanged.

Other changed files: `features/history/components/HistoryScreen.test.tsx` and
`features/glucose/components/CareResponsive.test.tsx` under `mobile/`,
`mobile/eslint/design-system-baseline.json`, and this guide. The History test now
uses the existing GlucoseTestProvider, which supplies QueryClient and deterministic
fixtures; it previously mounted the production provider without its required client.

The batch removes 98 arbitrary-utility and two numeric-size legacy allowances;
four retained utilities move to explicit, explained exceptions. Renderer tests
check date filtering/validation, calendar selection, drafts across all target widths
and short windows, bounded dialog scrolling structure, units, toggle state,
navigation/sign-out and both timeline action labels. They check emitted text styles,
not native text measurement, flex layout or keyboard/touch behavior. Native visual
checks at the target widths, short heights and enlarged text remain required.

## Guardrails

Run these from `mobile/`:

```sh
npm run lint                    # All app/shared source and custom rules
npm run typecheck               # Whole project, including primitive type contracts
npm run typecheck:design-system # Isolated foundation/type-contract check
npm run test:design-system     # Custom ESLint rules and real-config regression tests
npm test                      # Rule tests, then the existing Jest suite
```

The local ESLint plugin requires no new package. In production source under app,
components, features and hooks, the following are errors:

- `design-system/no-arbitrary-values`: bracket utilities in strings or templates,
  including `className`, `contentContainerClassName`, class maps, and helper returns.
  Arbitrary properties such as `[width:48px]` also require an exception.
- `design-system/no-numeric-sizes`: nonzero literal size properties, including
  width/height/min/max, font size/line height, spacing, gap and borders/radii.
  It checks object properties in inline styles, arrays, callbacks, StyleSheet
  definitions and navigation options, including numeric conditional branches.
- `design-system/explain-exceptions`: named design-system disable comments need a
  reason after `--`. ESLint also rejects unused disable comments.

Use tokens for fixed sizes. Percentages, zero resets, flex factors, aspect ratios,
StyleSheet.hairlineWidth, token references and calculated layout values remain
available. The rules are static checks, not a full data-flow analysis: they do not
trace arbitrary variables/functions or prove that a calculation is responsive.
Numeric SVG/icon props and domain data are outside the numeric object-property
check. Avoid hiding hard-coded sizes in aliases, calculations or assembled strings.
Token definitions are outside these rules; missing tokens still need approval.
Test/spec files are excluded from these two sizing checks.

### Existing debt

`mobile/eslint/design-system-baseline.json` now records 209 arbitrary utilities
and 12 numeric-size occurrences in 28 files (after migration batch 5). This is a temporary migration
allowlist, not the approved token vocabulary. Each allowance is scoped to a file,
rule, value and occurrence count. An extra copy, a new value or a new file fails
lint. Removed occurrences produce stale-allowance errors in remaining files.

During a migration batch, remove/reduce the corresponding allowances; remove the
whole entry when deleting a file. Do not expand or regenerate the allowlist to
silence new code. A matching value moved within the same file can still consume
an existing allowance; review remains necessary until that file is migrated.

### Necessary geometry

Use a narrow exception with an explanation, rather than a blanket disable:

```tsx
// eslint-disable-next-line design-system/no-arbitrary-values -- Calendar cells occupy exactly one seventh of their parent.
const calendarCellClass = "w-[14.2857%]";

// eslint-disable-next-line design-system/no-numeric-sizes -- The supplied bitmap has an intrinsic 46dp display width.
const artworkStyle = { width: 46 };
```

Place the comment immediately before the reported line. For larger calculations,
keep a nearby explanation of the coordinate system. Remove disable comments once
the exception is no longer needed. ESLint disable comments remain an explicit
escape hatch; they are not a substitute for an approved new token.

### Editor and types

VS Code workspace settings explicitly associate `mobile/**` with the existing
Tailwind config, enable completions in string values, and recognize both
`className` and `contentContainerClassName`. The workspace recommends Tailwind CSS
IntelliSense and ESLint. ESLint's working directory is `mobile/`, matching the CLI.
These settings follow the [official IntelliSense configuration](https://github.com/tailwindlabs/tailwindcss-intellisense#experimental-extension-settings).

After editing tokens/config, restart the Tailwind language server (or reload VS
Code) and Expo if needed. In a TSX class attribute, `px-screen-`, `text-body`,
`size-icon-` and `max-w-` should suggest the custom tokens. Variant, tone, weight,
gap, content-width and grid-column props use TypeScript completion directly.

`mobile/type-tests/primitives.tsx` is compile-only and must never be imported by
the app. Its valid examples must compile; invalid examples use `@ts-expect-error`.
If a primitive accidentally widens a prop to accept arbitrary strings/numbers,
TypeScript reports an unused expectation and the check fails. No runtime screen
or preview is added.

References: [Android window size classes](https://developer.android.com/develop/ui/views/layout/use-window-size-classes),
[NativeWind v4](https://www.nativewind.dev/blog/announcement-nativewind-v4),
[React Native text scaling](https://reactnative.dev/docs/text).
