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
physical hinge. Phase 4 is in progress; batch 1 covers the shared screen width
limit and Today metric layout. Remaining screens still need feature-level migration.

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
- The six-dp progress stroke remains a documented exception. Colors, card padding,
  four-dp progress radius, shadow and progress percentages are preserved. The
  redundant 112dp minimum is removed so content determines card height.
- No new tokens are added. Proposed for approval: `progress-track=6dp`, to replace
  the temporary progress-stroke exception while preserving its appearance.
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

`mobile/eslint/design-system-baseline.json` now records 489 arbitrary utilities
and 20 numeric-size occurrences in 49 files (after migration batch 1). This is a temporary migration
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
