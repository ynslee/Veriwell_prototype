# Mobile design system

Use this guide when building or changing React Native screens. Choose named
spacing, typography and sizing tokens, let content fit its parent, and use the
shared primitives for common layouts.

## Build a screen

Keep feature screens in `mobile/features/<feature>/components/` and compose them
from the app routes. This example uses imports relative to that directory:

```tsx
import { View } from "react-native";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { Grid, Stack, Text } from "../../../components/ui";

type OverviewProps = {
  items: { id: string; label: string; value: string }[];
  onAdd: () => void;
};

export function OverviewScreen({ items, onAdd }: OverviewProps) {
  return (
    <ScreenContainer maxWidth="dashboard">
      <Stack gap="section">
        <Text variant="page-title">Overview</Text>
        <Grid cols={{ base: 1, md: 2, lg: 3 }} gap="lg">
          {items.map((item) => (
            <View key={item.id} className="min-w-0 rounded-md border border-border bg-surface p-lg">
              <Text variant="small" tone="muted">{item.label}</Text>
              <Text variant="metric" constrained>{item.value}</Text>
            </View>
          ))}
        </Grid>
        <PrimaryButton label="Add entry" onPress={onAdd} />
      </Stack>
    </ScreenContainer>
  );
}
```

Start with one column for content that needs room. Use two columns on compact
windows only when the cards remain readable at 320dp and with enlarged text.

## Choose a class or primitive

| Need | Use |
| --- | --- |
| App screen with safe areas, scrolling and bounded content | `<ScreenContainer>` |
| Form / reading page / dashboard | `maxWidth="form"` / `"reading"` / `"dashboard"` |
| Screen with explicit safe-area and scroll configuration | `<Screen>` from `components/ui` |
| Bounded content inside a screen | `<Container maxWidth="form">` |
| Bounded section with space after it | `<Section>` |
| Vertical spacing between children | `<Stack gap="lg">` |
| Horizontal children that can wrap | `<Row gap="sm" wrap>` |
| Responsive columns | `<Grid cols={{ base: 1, md: 2, lg: 3 }}>` |
| Body copy / secondary copy | `<Text variant="body">` / `tone="muted"` |
| Main or secondary action | `<PrimaryButton>` / `variant="secondary"` |
| Custom touch control | `min-h-touch min-w-touch` |
| Compact touch control | `min-h-touch-compact min-w-touch-compact` |
| Input that can grow with text | `min-h-input` |
| Icon / avatar | `size-icon-md` / `size-avatar-md rounded-full` |
| Card | `rounded-md border border-border bg-surface p-lg` |
| Dialog width and corners | `w-full max-w-dialog rounded-dialog` |
| Section spacing / related-item spacing | `gap-section` / `gap-sm` |

## Lay out content responsively

Use these mechanisms in order:

1. **Flex and wrapping.** Let rows grow, shrink and wrap. Give text containers
   `min-w-0 flex-1` and fixed decorative icons `shrink-0`.
2. **Fractions with bounds.** Use `w-full`, `w-1/2` or `basis-1/3` with an
   appropriate maximum width. Two `w-1/2` children plus a gap exceed the parent;
   use Grid for equal columns with gaps, or growing fraction bases for form rows.
3. **Aspect ratios.** Use `aspect-square` or another proportional box for images
   and drawings, with `w-full` and a maximum size.
4. **Breakpoints.** Change columns or layout direction when the content needs it.
   Breakpoints describe window width, not a phone/tablet model.
5. **Parent measurements.** For calculations classes cannot express, measure the
   actual parent with `onLayout`. Container-query utilities are not configured in
   this project's Tailwind setup.
6. **Window dimensions.** Use `useBreakpoint()` for render decisions or font-scale
   conditions that classes cannot express. Do not cache `Dimensions.get()` at
   module scope.

Keep complete class names in source so Tailwind can discover them. Use a map such
as `{ compact: "max-w-form", wide: "max-w-dashboard" }` rather than constructing
`max-w-${size}` dynamically.

### Screens, safe areas and scrolling

Use [ScreenContainer](../mobile/components/ScreenContainer.tsx) for app screens.
It delegates to [Screen](../mobile/components/ui/Screen.tsx) and inherits its
safe-area edges from `ScreenSafeAreaEdgesContext`.

| Placement | Safe-area configuration |
| --- | --- |
| Tab screen | Inherit the tabs layout's top/left/right edges; AppTabBar owns the bottom inset |
| Below an opaque native header | Pass `edges={["right", "bottom", "left"]}`; the header owns the top inset |
| Full-screen form with its own header | Default to all four edges |
| Overlay or transparent navigation | Set edges explicitly and account for the measured overlay |

```tsx
<ScreenContainer maxWidth="form" edges={["right", "bottom", "left"]}>
  <Form />
</ScreenContainer>
```

Screen supplies horizontal gutters of 24dp at base, 32dp at md and 40dp at lg,
16dp top spacing and 24dp bottom content spacing. Content limits apply **inside**
the gutters. Avoid adding a second page gutter to nested containers.

Scrolling is enabled by default. Use `scroll={false}` for a pane or a screen that
owns a FlatList; keep the list as the scrolling surface. Short landscape windows
must still allow users to reach the final control.

For custom scrolling, Screen accepts `scrollViewProps`. For an overlay, pass its
measured clearance as `bottomOffset`, excluding safe-area padding already owned
by Screen. In-flow navigation such as AppTabBar needs no extra bottom offset.
Use a keyboard-avoiding parent when the form needs it, and check keyboard behavior
on each platform.

Screen and ScreenContainer expose `scrollViewRef` for the scrolling view and
`contentRef` for a measurable content wrapper. Use these when implementing focus
or validation-error scrolling instead of calculating a field's position from
assumed heights.

### Container, Section, Stack and Row

- **Container** fills available width, centers itself and applies a named maximum
  width. Its default is `reading`; `maxWidth="none"` removes the limit.
- **Section** adds `mb-section` to Container. Choose either that margin or a
  surrounding Stack gap when separating sections, to avoid doubling the space.
- **Stack** arranges children vertically; **Row** arranges them horizontally.
  Both default to `gap="md"` and accept a typed spacing name and `wrap` prop.
- Layout primitives accept native View props, `className` and `style`.

### Grid

```tsx
<Grid cols={{ base: 1, md: 2, lg: 3 }} gap="lg">
  {items.map((item) => <Card key={item.id} item={item} />)}
</Grid>
```

`cols` requires `base` and accepts counts from 1 to 6. Omitted breakpoints inherit
the previous count. The default is one column with an md gap.

Window width selects the column count; measured parent width determines each
cell's width after gaps. A Grid inside a narrow pane can therefore have narrower
cells than a Grid in a full-width screen at the same breakpoint. Choose counts
that suit the intended parent. Use Row with wrapping for chips or other items
that should flow according to their own content width.

Keep child keys stable when resizing so inputs and local state stay mounted.

### Breakpoints

| Name | Minimum window width, dp |
| --- | ---: |
| base | 0 |
| sm | 360 |
| md | 600 |
| lg | 840 |
| xl | 1200 |

Use base styles for compact windows. The 600dp and 840dp boundaries correspond to
compact (<600), medium (600–839) and expanded (≥840) window sizes; xl provides a
further large-window refinement. A breakpoint variant applies at its minimum
width and above, for example `flex-col md:flex-row`.

[useBreakpoint](../mobile/hooks/useBreakpoint.ts) exposes `breakpoint`, `width`,
`height`, `fontScale`, `isAtLeast(name)`, `isCompact`, `isMedium` and `isExpanded`.
`isTablet` is a compatibility alias for width ≥600dp; it does not identify hardware.
The hook updates as the window changes, including rotation and split-screen.

## Pick tokens

[mobile/constants/tokens.ts](../mobile/constants/tokens.ts) is the single source
of values and TypeScript token types. [tailwind.config.cjs](../mobile/tailwind.config.cjs)
loads that file and exposes the tokens as utilities. Import tokens for native
props that do not take classes:

```tsx
import { colors, sizing } from "../../../constants/tokens";

<CaretRightIcon size={sizing["icon-md"]} color={colors.muted} />
```

Sizes are dp on native. Tailwind uses explicit px for these tokens. NativeWind's
native rem default is 14, so default Tailwind names such as `text-base` are not a
reliable substitute for an explicitly sized typography token.

### Spacing

| Name | dp | Typical use |
| --- | ---: | --- |
| none | 0 | Reset spacing |
| xs | 4 | Tight related content |
| sm | 8 | Icon/label gaps, chips |
| md | 12 | Related controls, compact card padding |
| lg | 16 | Card padding, standard row gaps |
| xl | 24 | Larger component spacing |
| xxl, 2xl | 32 | Wide-screen gutters, larger gaps |
| 3xl | 40 | Expanded-screen gutters |
| 4xl | 48 | Large spacing |
| 5xl | 64 | Extra-large spacing |
| gutter, control-x | 16 | Standard gutter or control horizontal padding |
| screen-x, section | 24 | Page horizontal padding or section separation |
| control-y | 12 | Control vertical padding |

Use semantic aliases when they describe the job: `px-screen-x`, `gap-section`,
`px-control-x py-control-y`. Use the same names in typed props, such as
`<Stack gap="section">`.

### Typography

Use the shared [Text](../mobile/components/ui/Text.tsx). Select a variant for the
content's role, then an optional weight and tone:

```tsx
<Text variant="section-title">Medication details</Text>
<Text variant="body" tone="muted">Instructions and supporting information.</Text>
<Text variant="metric" weight="black" constrained>6,842</Text>
```

| Variant | Size / line height, dp | Default weight | Use for |
| --- | --- | --- | --- |
| caption | 12 / 17 | regular | Metadata, brief supporting labels |
| small | 14 / 20 | regular | Secondary copy |
| body | 15 / 22 | regular | Standard copy |
| body-lg | 16 / 24 | regular | Prominent copy or controls |
| label | 15 / 20 | bold | Form/control labels |
| section-title | 18 / 24 | bold | Section headings |
| title | 20 / 28 | bold | Component headings |
| dialog-title | 22 / 28 | bold | Dialog headings |
| page-title | 28 / 36 | extrabold | Screen headings |
| headline | 30 / 38 | black | Prominent headings |
| metric | 44 / 48 | black | Primary card values |
| reading | 72 / 88 | extrabold | Large standalone values with room to fit |

Weights are `regular` (400), `semibold` (600), `bold` (700), `extrabold` (800) and
`black` (900). Tones are `default`, `muted`, `primary`, `danger` and `inverse`.
Use inverse text on a suitable filled surface.

Text supplies size, line height and weight directly from the tokens. Use its
`variant` and `weight` props rather than adding conflicting font utilities.
Use `className` for spacing, alignment and other layout. TextInput is a native
component; give it token typography through utilities or native styles.

Typography does not enlarge automatically at md/lg. System font scaling is on
by default. Ordinary prose is uncapped; `constrained` caps controls/readouts at 2×.
`maxFontSizeMultiplier` can override the cap when necessary. Allow wrapping and
height growth first, and test large text before changing the cap.

### Sizes and content limits

| Token family | Values, dp | Example |
| --- | --- | --- |
| icon-xs / sm / md / lg / xl / hero | 16 / 20 / 24 / 28 / 32 / 36 | `size-icon-md` |
| avatar-sm / md / lg / xl | 32 / 40 / 48 / 64 | `size-avatar-lg` |
| touch-compact / touch | 44 / 48 | `min-h-touch min-w-touch` |
| button / input | 52 / 52 | `min-h-button`, `min-h-input` |
| progress-track | 6 | `h-progress-track` |
| tab-indicator | 3 | `border-b-tab-indicator` |
| setting-row-min | 88 | `min-h-setting-row-min` |
| context-tile | 80 | `min-h-context-tile min-w-context-tile` |
| notes-min | 96 | `min-h-notes-min` |
| tag-results-max | 320 | `max-h-tag-results-max` |

| Content limit | Maximum width, dp | Use for |
| --- | ---: | --- |
| form | 600 | Forms and narrow task flows |
| reading | 720 | General screen content; default for Screen/Container |
| dashboard | 1120 | Multi-column overview content |
| dialog-sm | 360 | Compact pickers |
| dialog | 420 | General dialogs |

These limits work as `maxWidth` props on Screen, ScreenContainer, Container and
Section, or as `max-w-*` utilities. `maxWidth="none"` is available when a parent
already supplies the intended bounds.

Prefer minimum heights for text-bearing controls. An icon's visual size is
separate from its touch target: place a 24dp glyph inside a 44–48dp control.

### Radii, shadows and colors

| Radius name | dp |
| --- | ---: |
| xs | 4 |
| sm | 6 |
| md | 8 |
| lg | 12 |
| xl | 20 |
| dialog | 24 |
| pill | 999 |

Use `rounded-md` for a standard card, `rounded-dialog` for a dialog and
`rounded-pill` or `rounded-full` for pills/circles.

Shadows are `shadow-card`, `shadow-section`, `shadow-popover`, `shadow-navigation`
and `shadow-floating-action`. For native style props, use the corresponding
`shadows` token, for example `style={{ boxShadow: shadows.card }}`.

| Role | Color names for utilities |
| --- | --- |
| Page and surfaces | background, surface, surface-muted |
| Copy and borders | text, muted, text-muted, border, disabled |
| Actions | primary, primary-pressed |
| Status and accents | accent, danger, orange, purple |
| Mock content | mock-surface, mock-border, mock-text |
| Placeholder content | placeholder-surface, placeholder-border, placeholder-text |
| Feature icons | glucose-icon, glucose-icon-surface, care-team, activity |
| Shadow color | shadow |

Apply colors by role: `bg-surface`, `text-muted`, `border-border`. Native exports
use camelCase where needed (`colors.surfaceMuted` → `bg-surface-muted`). `muted`
and `text-muted` share a color; their text utilities are `text-muted` and
`text-text-muted` respectively. Prefer Text's `tone="muted"` for secondary copy.

Opacity tokens are `opacity-mock` (0.72), `opacity-placeholder` (0.52) and
`opacity-placeholder-soft` (0.68). The app uses a light palette. Tailwind's
`darkMode: "class"` setting alone does not provide dark-mode colors.

## Common patterns

These fragments use React Native components and the shared primitives described
above; callbacks and data come from the containing component.

### A row with wrapping text and a trailing control

```tsx
<Row gap="sm" className="items-center">
  <Text className="min-w-0 flex-1">{description}</Text>
  <Pressable accessibilityRole="button" accessibilityLabel="Open details"
    onPress={onOpen} className="size-touch shrink-0 items-center justify-center">
    <CaretRightIcon size={sizing["icon-md"]} color={colors.muted} />
  </Pressable>
</Row>
```

### Paired fields whose labels may wrap

```tsx
<Row gap="md" wrap className="items-end">
  <View className="min-w-0 flex-1 basis-1/3 gap-sm">
    <Text variant="label">Strength amount</Text>
    <TextInput accessibilityLabel="Strength amount" className="min-h-input text-body" />
  </View>
  <View className="min-w-0 flex-1 basis-1/3 gap-sm">
    <Text variant="label">Strength unit</Text>
    <TextInput accessibilityLabel="Strength unit" className="min-h-input text-body" />
  </View>
</Row>
```

Bottom alignment keeps equal-height inputs aligned when their labels use different
numbers of lines. Use it when the fields have matching bottom spacing. Fields with
help/errors below the input or different control heights need their own alignment;
do not truncate labels or reserve a fixed label height to force a match.

### Chips that flow within their parent

```tsx
<Row gap="sm" wrap>
  {tags.map((tag) => (
    <Pressable key={tag.id} accessibilityRole="button" onPress={() => onSelect(tag.id)}
      className="min-h-touch-compact max-w-full justify-center rounded-pill bg-surface-muted px-md py-sm">
      <Text variant="small" constrained>{tag.name}</Text>
    </Pressable>
  ))}
</Row>
```

### A proportional image with bounded growth

```tsx
<Image source={source} resizeMode="cover"
  className="aspect-square w-full max-w-dialog self-center rounded-md" />
```

### An input that respects enlarged text

```tsx
<TextInput
  accessibilityLabel="Medication name"
  allowFontScaling
  maxFontSizeMultiplier={fontScaling.constrainedMax}
  value={name}
  onChangeText={setName}
  className="min-h-input rounded-md border border-border bg-surface px-control-x py-control-y text-text"
  style={{ fontSize: typography.body.size, lineHeight: typography.body.lineHeight }}
/>
```

Import `fontScaling` and `typography` from the tokens file. Use the same scaling
props on other inputs. Keep validation text in normal flow so the form can grow,
and make the first invalid field reachable when the keyboard is open.

### A dialog that fits short windows

```tsx
<SafeAreaView className="flex-1 items-center justify-center px-lg py-lg">
  <View accessibilityViewIsModal
    className="w-full max-w-dialog overflow-hidden rounded-dialog bg-surface"
    style={{ maxHeight: "85%" }}>
    <ScrollView className="w-full shrink grow-0"
      contentContainerClassName="p-lg" keyboardShouldPersistTaps="handled">
      {dialogContent}
    </ScrollView>
  </View>
</SafeAreaView>
```

Place this inside a controlled Modal and, for editable content, an appropriate
KeyboardAvoidingView. Wire close, backdrop and native-back actions explicitly.
Keep the actions reachable by scrolling. Treat 85% as a proportional cap for this
pattern, not a fixed height to fill. For a picker that should scroll as a whole,
use a full-height ScrollView around the bounded card instead.

## Keep new code consistent

### Use the guardrails

The local ESLint rules apply to production UI source in `app`, `components`,
`features` and `hooks`:

| Rule | What to fix |
| --- | --- |
| `design-system/no-arbitrary-values` | Bracket utilities such as `w-[48px]`, including class maps and templates |
| `design-system/no-numeric-sizes` | Nonzero numeric style sizes, spacing, typography and borders in object properties, including StyleSheet and navigation options |
| `design-system/explain-exceptions` | Design-system disable comments without a reason after `--` |

Use responsive layout or a token before adding an exception. Zero resets,
percentages, flex factors, aspect ratios, `StyleSheet.hairlineWidth`, token
references and measured geometry are available. The numeric rule does not check
SVG/icon props or trace variables and calculations; use tokens there too instead
of hiding a literal in an alias. Test/spec files are excluded from the two sizing
rules. Keep `mobile/eslint/design-system-baseline.json` empty.

For necessary geometry or an asset's intrinsic size, explain the constraint next
to the value. If lint reports it, use a narrow disable on that line:

```tsx
// eslint-disable-next-line design-system/no-numeric-sizes -- This asset's intrinsic display width is 46dp.
const artworkStyle = { width: 46 };
```

For exact fractions, prefer a calculated percentage such as
``{ width: `${100 / 7}%` }`` for seven calendar columns. Document the coordinate
system for SVG/dial calculations. Do not add unused disable comments; ESLint
rejects them.

### Add a token deliberately

First check the existing scale and whether flex or content sizing removes the
need for a value. If a reusable role is missing, propose its name, value, intended
usages and effect on existing screens for approval before using it.

Add approved values to `mobile/constants/tokens.ts`, expose a utility in
`tailwind.config.cjs` if its family is not already mapped, and update this guide.
Update primitive variant maps/types when introducing a new variant. Do not keep a
second copy of the numeric value in the component or Tailwind config.

The primitive props are typed. `variant="giant"`, `gap={14}` and an unsupported
Grid breakpoint should fail TypeScript rather than becoming new vocabulary.
`mobile/type-tests/primitives.tsx` contains compile-only contracts; keep it out of
runtime imports.

### Use editor completion

Install the recommended Tailwind CSS IntelliSense and ESLint extensions. Workspace
settings associate `mobile/**` with `mobile/tailwind.config.cjs` and recognize
`className` and `contentContainerClassName`. Use completion for `px-screen-`,
`size-icon-`, `max-w-` and typed primitive props.

After changing tokens or Tailwind config, restart Expo and reload the Tailwind
language server if suggestions are stale. Keep complete class names in files
covered by Tailwind's content paths (`app`, `components`, `features`).

## Display and enter times

Use `useTimePreferences()` from `mobile/hooks/useTimePreferences` for time text.
The Settings → Time format choice applies across the app, defaults to 24-hour
time, and persists on the device. Both formats use the device's current timezone.

```tsx
const { formatTime, formatDateTime, formatClockTime } = useTimePreferences();

// A timestamp is an instant: convert it to device local time for display.
<Text>{formatTime(measurement.measuredAt)}</Text>
<Text>{formatDateTime(measurement.createdAt)}</Text>

// A daily schedule is a wall-clock time, without a date to convert.
<Text>{formatClockTime(dose.time)}</Text>
```

Use the shared `TimeInput` and `ClockPicker` from `mobile/components` for entry.
Pass controlled `value`/`onChangeText` to `TimeInput`, and
`value`/`onSelect`/`onClose` to `ClockPicker`. Values and successful selections
are canonical `HH:mm`, even in 12-hour mode. `TimeInput` retains invalid or
incomplete drafts for form validation; do not save them without validating.
Use `editable={false}` for read-only times. Medication `FormField` supports
`time` to include the shared input and clock button.

Keep display formatting out of persistence. Measurement timestamps remain UTC
ISO strings; the glucose form converts the entered local date and canonical time
at submission. Changing the display preference must not change a draft's instant
or a saved timestamp. For pure services, use `mobile/utils/time` and pass the
current `timeFormat` explicitly. Avoid hard-coded AM/PM text and direct
`toLocaleTimeString()`/`toLocaleString()` calls that bypass the preference.

The Today chart shows eight elapsed hours, with ticks at even local hours. It
omits skipped DST hours and adds UTC offsets when an hour repeats. Point values
stay visible; point times are included in their accessibility labels. Tapping a
dot opens that measurement. Use native `Pressable` targets above chart drawings,
with at least 44dp touch targets and a label containing the value and time.

## Check a screen before review

Run commands from `mobile/` using the Node version in `.node-version`:

```sh
npm run lint
npm run typecheck
npm run typecheck:design-system
npm run test:design-system
npm test
```

Use focused component tests while iterating. Renderer tests can check state,
props and layout calculations; they do not prove native text fits or that a
keyboard leaves controls reachable.

For screen changes, review on a native runtime:

- Widths 320, 360, 412, 600, 840 and 1024dp, including portrait and short landscape
  windows and values around breakpoint boundaries.
- Default and enlarged system text, long labels, validation errors and empty or
  loading states. Text must remain readable and controls must grow without clipping.
- Keyboard-open forms, dialogs and the last screen action. Check navigation and
  safe-area padding on devices with cutouts and system navigation bars.
- Repeated resizing, rotation and split-screen. Preserve drafts, selections and
  open-dialog state while layout updates.

Keep orientation settings in app configuration and native projects consistent;
rebuild native apps when those settings change. Window responsiveness does not
provide hardware hinge detection. Record any unverified native cases in the
change's review notes.
