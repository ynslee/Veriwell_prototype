# English UI extraction — Phase 1

All ten approved namespaces are bundled from `mobile/src/i18n/locales/en/`. English is the fixed default and fallback. No language detection, picker, backend plugin, remote loading, or caching was added. Fixture files are unchanged, as requested.

## Resources

Counts include each `_one` and `_other` JSON leaf separately. Keys have at most two levels; component calls, service calls, and stored key maps are checked against the English resource types.

| Namespace | Keys | Scope |
| --- | ---: | --- |
| `common` | 53 | Shared actions, date validation, clock and calendar controls |
| `navigation` | 18 | Headers, tabs and shared Review navigation |
| `auth` | 30 | Forms, session UI, local validation and request fallbacks |
| `glucose` | 272 | Entry, details, tags, targets, charts and local errors |
| `settings` | 52 | Care screen, preferences, persistence and sync |
| `today` | 44 | Dashboard, greetings, log and reminders |
| `history` | 29 | Timeline, date/category filters and empty states |
| `trends` | 107 | Charts, statistics, recording activity and comparisons |
| `medications` | 139 | Catalog, forms, schedules, reminders and logging |
| `coach` | 4 | Coaching placeholders |

**Total: 748 keys.**

`src/i18n/index.ts` statically imports English JSON, initializes synchronously, and is imported once by the root app layout. `src/i18n/i18next.d.ts` augments `i18next.CustomTypeOptions`, which supplies react-i18next key types, and declares the requested react-i18next interface. This follows [i18next’s TypeScript resource-typing mechanism](https://www.i18next.com/overview/typescript). Negative compile-time examples cover both service and React translation functions.

## Validation

- `tsc --noEmit` and ESLint passed after every namespace batch. Final lint includes `src/` and the key checker.
- `npm run check:i18n` passes: no missing or unused English keys. The checker also rejects keys deeper than two levels and incomplete English plural pairs. It never modifies resource files. A temporary fixture verified that valid keys pass and missing/unused keys each fail without changing JSON.
- New i18n regression tests: 11 passed, including all combinations of reading/day plurals, call-time label/schema translation, raw interpolation, list separators, number formatting, and independence of date filtering from displayed labels.
- Final Jest run, with `EXPO_PUBLIC_USE_MOCKS=false`: **476 passed, 2 failed, 2 skipped**. The two failures below were reproduced in the untouched baseline checkout.
- Design-system tests and the design-system TypeScript project passed.
- Expo production export passed for **web, Android, and iOS**, using Node 26.11.1. Output: `/tmp/veriwell-i18n-rebased-export`.
- Native APK/Detox build was attempted and stopped because `JAVA_HOME` is unset and `java` is unavailable. Device tests and visual device comparison remain unverified.
- JSX text and the accessibility/placeholder/title/label/helper props were scanned: no hardcoded English UI literals remain in the covered source. Remaining English literals are internal identifiers, drug names, developer diagnostics, or the explicitly excluded fixture content.
- No CSS, layout tokens, or physical directional styles were changed. Existing renderer tests exercise the English text, typography, controls, navigation and responsive behavior.

### Existing test failures

Two tests in `mobile/features/glucose/components/GlucoseForms.test.tsx` attempt to operate trend controls that the existing screen hides with `showTrendSection = false`:

- “preserves precision and timestamps when editing notes, context, trend, and tags”
- “uses the preferred unit and preserves the original record when discarded”

The same failures occur before this extraction with mock mode disabled. The baseline run with default mock mode also exposes persistent mock-state assumptions and a time-dependent Trends fixture test. Fixture data and the hidden-editor behavior were preserved. Auth provider mocks were updated to the current service interface; the glucose summary mock was extended for the translated status-label helper.

## Needs decision

### Formatting and input contracts — intentionally preserved

These existing formatters were flagged instead of silently changing visible output or numeric/date parsing:

- `mobile/features/glucose/services/glucose.ts:23`: mmol/L uses one fixed decimal; mg/dL uses an ungrouped rounded integer. Intl rounding/grouping/scientific notation can differ. `parseGlucoseTargetInput` also parses the displayed result with `Number`, so localizing it needs a coordinated input/precision decision.
- `mobile/features/trends/components/TrendsSummary.tsx:59`: daily measurement average retains its original one-decimal output.
- `mobile/utils/date.ts:5`: day headings still use the device locale; changing to fixed English can change current output on non-English devices. The formatter is currently created at module load.
- `mobile/utils/time.ts:9` and `mobile/utils/time.ts:12`: existing date/time output follows the device locale and explicit 12/24-hour preference.
- `mobile/utils/datePicker.ts:22`, `mobile/features/glucose/services/glucoseChart.ts:25`, `mobile/features/trends/services/trends.ts:97`: calendar headings and chart ticks retain the existing device-locale output.
- `mobile/utils/date.ts:89`, `mobile/utils/time.ts:28`, `mobile/utils/datePicker.ts:33`: fixed DD-MM-YYYY and HH:mm strings are parser/storage contracts as well as editable values. Medication dates use dd.mm.yyyy and existing fixture strings. Do not replace these with locale-formatted strings without updating parsing and validation.
- `mobile/features/trends/components/GlucoseScatterPlot.tsx:36`: tick text is obtained by removing a unit substring from displayed text. Replace this with a dedicated numeric formatter when the unit formatting contract is redesigned.
- `mobile/features/medications/components/MedicationDetailsScreen.tsx:63`: medication amounts/units are record strings, including fixture text, and were not parsed or reformatted.
- `mobile/utils/date.ts:56`: the parser also recognizes the English token `today`; translating instructions must not imply that localized day words are accepted. Decide the input grammar before adding those tokens.
- `mobile/hooks/useClockPicker.ts:8`: clock readouts and dial digits now use Intl with the existing English zero padding. Canonical input times remain Latin HH:mm strings.
- New dashboard number/percentage output and comma-separated tag/schedule lists use Intl with the current i18n language. The list style is `unit`/`short` to preserve the existing English commas; confirm whether future languages should use conjunction lists instead.

### Backend and record content

- `mobile/features/auth/api/authApi.ts:78`: server `detail` and `non_field_errors` are displayed verbatim. `mobile/features/auth/api/authApi.ts:85` gathers server field errors; `mobile/features/auth/components/AuthScreen.tsx:14` retains their existing space-joined display. Decide which error codes should map to client keys in a later phase.
- `mobile/features/glucose/api/glucoseEntriesApi.ts:119`: glucose error envelopes retain backend `message`, `code`, and `details`. Only frontend fallback errors were extracted.
- `mobile/features/glucose/services/glucoseHistory.ts:33` and `mobile/features/glucose/components/RemoteGlucoseDetails.tsx:30`: tag names and notes remain record content, not UI translations.
- `mobile/features/today/services/todayGreeting.ts:6`: the profile display name remains user/backend content.
- `mobile/fixtures/{glucose,medications,tags,trends,user,settings}.ts` are unchanged. Medication names, record instructions, quantities, schedules, notes, and tag names from fixtures remain untranslated by explicit instruction.
- `mobile/features/auth/schemas/authApi.ts:4` and `mobile/features/glucose/schemas/glucoseApi.ts:15`: Zod also produces implicit library-generated English validation messages. These are not hardcoded repository literals; the existing error output is preserved. Decide how to map validation issue codes before localizing these generated messages.
- No CMS or remote-config text source was found. No custom share-sheet or permission-rationale text was found. Medication notification preview text is extracted; notification delivery is not implemented.

### Ambiguous labels and retained data identifiers

- `mobile/features/medications/components/MedicationSearchControls.tsx:70`: “List” names the listed-medication source badge. Confirm the intended translated terminology.
- `mobile/features/medications/components/MedicationRows.tsx:41`: “Log” is the action to record a dose; it has a medication-specific key rather than a shared noun/action key.
- `mobile/features/glucose/components/CareScreen.tsx:123`: “Open” is the medications row action; “Edit” is the target row action. They remain feature-specific.
- `mobile/components/ReviewHeader.tsx:8`: “Review,” “Care,” “Coach,” and “Reports” are navigation concepts. Confirm their product terminology with translators.
- `mobile/features/glucose/services/glucose.ts:73`: legacy `random` and current `other` both display “Other”; legacy `before_sleep` displays “Before sleep.” Existing mapping is preserved; confirm the intended distinction.
- `mobile/features/medications/components/MedicationScheduleControls.tsx:50` and `mobile/features/medications/components/MedicationScheduleScreen.tsx:71`: repeated single-letter weekday initials (M/T/W/T/F/S/S) come from record data and a draft default. Their day identities are ambiguous without an explicit weekday model. Fixture values remain unchanged.
- `mobile/features/medications/components/MedicationScheduleScreen.tsx:67`: newly created dose labels, default quantities, and editable tag text are translated when the user creates the draft. Existing fixture/user content is not relabeled on language changes.
- Internal English identifiers remain in `components/ReviewHeader.tsx`, `features/history/services/history.ts`, `features/trends/services/trends.ts`, `features/glucose/services/glucose.ts`, `features/medications/constants.ts`, and `features/today/components/TodayHeader.tsx`. Each display path uses a separate key map. Do not translate identifiers passed to filtering, selection, routes, or business logic.
- The former `formatDayLabel(...) === "Today"` comparison now uses `isToday`; Trends context grouping now uses stable context IDs. Glucose status comparisons retain their existing internal values, and the displayed status is translated separately.

### Whole sentences, plural forms, and casing

- `mobile/features/auth/components/AuthScreen.tsx:52`: account-switch prompts and their tappable links use one indexed-tag `<Trans>` resource per sentence, preserving the original component tree.
- `mobile/features/glucose/components/GlucoseTagDialog.tsx:38`, `mobile/features/glucose/components/GlucoseFormFields.tsx:109`, `mobile/features/trends/components/AverageGlucoseHeader.tsx:16`: formerly split sentences now use whole messages. Keep punctuation and placeholders inside those messages.
- `mobile/features/trends/services/trendsComparisonPresentation.ts:47`: two independent counts use full-sentence reading/day plural combinations. The planned languages use the existing singular/other paths; revisit day categories before adding languages requiring additional plural categories.
- `mobile/src/i18n/locales/en/trends.json:60`: the existing “{{recordedDays}} of {{count}} days recorded” and recording-days accessibility wording retain “days” even for one, to preserve output. Confirm whether a later copy change should correct this.
- `mobile/features/today/services/todayGreeting.ts:9` and `mobile/features/medications/components/MedicationSearchControls.tsx:64`: existing capitalization of a name/initial remains. These transforms can behave differently with Turkish, German ß, and multi-code-point characters.
- `mobile/features/glucose/components/GlucoseFormFields.tsx:41`: the existing CSS uppercase treatment remains for Context, When, Tags, and Notes. Review casing with translators.

### Constrained text and physical layout

The following source locations need longer-text or RTL review. They are report-only and were not converted to logical properties. Absolute chart/clock coordinates must be assessed separately from navigation/layout directions; blindly mirroring data plots would change meaning.

<details>
<summary>Explicit single-line/truncation settings (6 locations)</summary>

- `mobile/components/ClockPicker.tsx:21` — `<Pressable accessibilityRole="button" accessibilityLabel={t("common:clock.chooseHoursLabel")} accessibilityState={{ selected: clock.mode === "hour" }} onPress={clock.chooseHours} className="min-h-touch-compact min-w-0 fl…`
- `mobile/components/ClockPicker.tsx:23` — `<Pressable accessibilityRole="button" accessibilityLabel={t("common:clock.chooseMinutesLabel")} accessibilityState={{ selected: clock.mode === "minute" }} onPress={clock.chooseMinutes} className="min-h-touch-compact min-…`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx:98` — `{strings.map((text) => <Text key={text} testID={ˋglucose-chart-measure-${text}ˋ} variant="caption" weight="bold" constrained numberOfLines={1} style={{ maxWidth: plotWidth }}`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx:137` — `variant="caption" weight="bold" constrained numberOfLines={1} className="absolute text-center"`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx:142` — `accessible={false} variant="caption" weight="bold" tone="muted" constrained numberOfLines={1} className="absolute text-center"`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx:147` — `variant="caption" weight="bold" constrained numberOfLines={1} className="absolute"`

</details>

<details>
<summary>Text and controls with size/wrapping constraints (263 locations)</summary>

- `mobile/app/_layout.tsx:43` — `<Pressable accessibilityRole="button" accessibilityLabel={t("navigation:screens.backLabel")} onPress={() => router.back()} hitSlop={spacing.sm} className="size-touch-compact items-center justify-center">`
- `mobile/components/AppTabBar.tsx:44` — `: label ? <Text variant="caption" weight="extrabold" constrained`
- `mobile/components/ClockPicker.tsx:20` — `<View className="min-w-0 flex-1 flex-row items-center gap-xs">`
- `mobile/components/ClockPicker.tsx:21` — `<Pressable accessibilityRole="button" accessibilityLabel={t("common:clock.chooseHoursLabel")} accessibilityState={{ selected: clock.mode === "hour" }} onPress={clock.chooseHours} className="min-h-touch-compact min-w-0 fl…`
- `mobile/components/ClockPicker.tsx:22` — `<Text variant="metric" constrained>:</Text>`
- `mobile/components/ClockPicker.tsx:23` — `<Pressable accessibilityRole="button" accessibilityLabel={t("common:clock.chooseMinutesLabel")} accessibilityState={{ selected: clock.mode === "minute" }} onPress={clock.chooseMinutes} className="min-h-touch-compact min-…`
- `mobile/components/ClockPicker.tsx:25` — `<View className="shrink-0 gap-xs">`
- `mobile/components/ClockPicker.tsx:26` — `<Pressable accessibilityRole="button" accessibilityLabel={clock.mode === "hour" ? t("common:clock.addHourLabel") : t("common:clock.addMinuteLabel")} onPress={clock.increment} className="min-h-touch-compact w-touch-compac…`
- `mobile/components/ClockPicker.tsx:27` — `<Pressable accessibilityRole="button" accessibilityLabel={clock.mode === "hour" ? t("common:clock.subtractHourLabel") : t("common:clock.subtractMinuteLabel")} onPress={clock.decrement} className="min-h-touch-compact w-to…`
- `mobile/components/ClockPicker.tsx:31` — `{(["AM", "PM"] as const).map((period) => <Pressable key={period} accessibilityRole="radio" accessibilityLabel={period === "AM" ? t("common:clock.amLabel") : t("common:clock.pmLabel")} accessibilityState={{ checked: clock…`
- `mobile/components/ClockPicker.tsx:35` — `<View {...dialGesture} testID="glucose-clock-dial" accessible={false} style={{ width: diameter, height: diameter, pointerEvents: "box-only" }}>`
- `mobile/components/ClockPicker.tsx:63` — `<View className={selected ? "rounded-full" : ""} style={{ position: "absolute", left: (tickX - tickWidth / 2 - left) * scale, top: (tickY - tickHeight / 2 - top) * scale, width: tickWidth * scale, height: tickHeight * sc…`
- `mobile/components/ClockPicker.tsx:64` — `{labeled ? <View className={ˋitems-center justify-center rounded-full ${selected ? "bg-primary" : "bg-surface-muted"}ˋ} style={{ width: buttonSize * scale, height: buttonSize * scale, pointerEvents: "none" }}><Text varia…`
- `mobile/components/ClockPicker.tsx:67` — `return <Pressable key={value} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ selected }} onPress={() => clock.selectDial(value)} className={ˋabsolute items-center justify-center …`
- `mobile/components/ClockPicker.tsx:71` — `<Pressable accessibilityRole="button" accessibilityLabel={t("common:clock.confirmLabel")} onPress={() => { onSelect(clock.time); onClose(); }} className="mt-md min-h-touch items-center justify-center rounded-md bg-primar…`
- `mobile/components/EmptyState.tsx:14` — `{action ? <View className="max-w-full self-start">{action}</View> : null}`
- `mobile/components/PickerDialog.tsx:16` — `<View accessibilityViewIsModal className="w-full max-w-dialog-sm rounded-dialog border border-border bg-surface p-lg">`
- `mobile/components/PickerDialog.tsx:18` — `<Text accessibilityRole="header" variant="title" className="min-w-0 flex-1">{title}</Text>`
- `mobile/components/PickerDialog.tsx:19` — `<Pressable accessibilityRole="button" accessibilityLabel={t("common:picker.closeLabel")} onPress={onClose} className="size-touch-compact shrink-0 items-center justify-center"><XIcon size={sizing["icon-md"]} color={colors…`
- `mobile/components/ReviewHeader.tsx:10` — `{(["History", "Trends"] as const).map((tab) => <Pressable key={tab} accessibilityRole="tab" accessibilityLabel={tab === "History" ? t("navigation:screens.historyLabel") : t("navigation:screens.trendsLabel")} accessibilit…`
- `mobile/components/ReviewHeader.tsx:11` — `<Text variant="body" weight="extrabold" tone={active === tab ? "primary" : "muted"} constrained className="text-center">{tab === "History" ? t("navigation:screens.historyTab") : t("navigation:screens.trendsTab")}</Text>`
- `mobile/components/ReviewHeader.tsx:13` — `<View accessibilityRole="tab" accessibilityLabel={t("navigation:screens.reportsLabel")} accessibilityState={{ disabled: true }} className="min-h-touch flex-1 justify-center pb-md opacity-placeholder"><Text variant="body"…`
- `mobile/components/TabIcon.tsx:32` — `<View className="size-button items-center justify-center rounded-pill bg-primary" style={{ boxShadow: shadows["floating-action"] }}>`
- `mobile/components/TabIcon.tsx:46` — `<View className="size-avatar-sm items-center justify-center">`
- `mobile/components/TimeFormatSetting.tsx:16` — `<Text variant="small" weight="bold" constrained tone={timeFormat === format ? "inverse" : "default"} className="text-center">{format === "24h" ? t("settings:time.twentyFourHourOption") : t("settings:time.twelveHourOption…`
- `mobile/components/TimeInput.tsx:25` — `return <View className="min-w-context-tile flex-1 flex-row flex-wrap items-center gap-xs">`
- `mobile/components/TimeInput.tsx:38` — `<Text variant="small" weight="bold" tone={editable ? "primary" : "muted"} constrained>{draft.period === "AM" ? t("common:clock.amLabel") : t("common:clock.pmLabel")}</Text>`
- `mobile/components/ui/Layout.tsx:12` — `return <View {...props} className={ˋw-full min-w-0 self-center ${maxWidth === "none" ? "" : widths[maxWidth]} ${className ?? ""}ˋ} />;`
- `mobile/components/ui/Layout.tsx:19` — `return <View {...props} className={ˋmin-w-0 flex-col ${wrap ? "flex-wrap" : ""} ${className ?? ""}ˋ}`
- `mobile/components/ui/Layout.tsx:23` — `return <View {...props} className={ˋmin-w-0 flex-row ${wrap ? "flex-wrap" : ""} ${className ?? ""}ˋ}`
- `mobile/components/ui/Layout.tsx:45` — `return <View {...props} className={ˋw-full min-w-0 ${className ?? ""}ˋ} style={style} onLayout={onLayout}>`
- `mobile/components/ui/Layout.tsx:46` — `<View className="w-full min-w-0 flex-row flex-wrap" style={{ gap: gapSize }} onLayout={(event) => {`
- `mobile/features/auth/components/AuthLoadingScreen.tsx:10` — `<Text variant="small" tone="muted" className="mt-md max-w-full text-center">{t("auth:session.restoringMessage")}</Text>`
- `mobile/features/auth/components/AuthScreen.tsx:41` — `<Text variant="small" weight="bold" tone="primary" constrained>{form.passwordVisible ? t("auth:screen.hidePasswordButton") : t("auth:screen.showPasswordButton")}</Text>`
- `mobile/features/auth/components/AuthScreen.tsx:53` — `<Text key="prompt" variant="small" tone="muted" className="max-w-full shrink text-center" />,`
- `mobile/features/auth/components/AuthScreen.tsx:55` — `<Pressable key="action" accessibilityRole="link" className="min-h-touch-compact max-w-full justify-center py-sm" />,`
- `mobile/features/auth/components/AuthScreen.tsx:56` — `<Text key="label" variant="small" weight="bold" tone="primary" constrained className="text-center" />`
- `mobile/features/glucose/components/AddGlucoseScreen.tsx:30` — `<View className="min-w-0 flex-1 basis-1/2">`
- `mobile/features/glucose/components/AddGlucoseScreen.tsx:47` — `<View className="max-w-full">`
- `mobile/features/glucose/components/CareScreen.tsx:37` — `<View className="size-avatar-xl shrink-0 items-center justify-center rounded-full bg-mock-surface">`
- `mobile/features/glucose/components/CareScreen.tsx:40` — `<View className="min-w-0 flex-1 basis-1/2 gap-sm">`
- `mobile/features/glucose/components/CareScreen.tsx:100` — `<Pressable accessibilityRole="button" onPress={() => { void retrySettingsSync().catch(() => undefined); }} className="min-h-touch-compact justify-center">`
- `mobile/features/glucose/components/CareScreen.tsx:101` — `<Text variant="small" weight="black" constrained>{t("settings:screen.retrySyncButton")}</Text>`
- `mobile/features/glucose/components/CareScreen.tsx:151` — `{onSignOut ? <Pressable accessibilityRole="button" onPress={onSignOut} className="mb-xl min-h-touch items-center justify-center rounded-md border border-border bg-surface px-lg py-sm">`
- `mobile/features/glucose/components/CareScreen.tsx:152` — `<Text variant="small" weight="bold" constrained className="text-center">{t("settings:screen.signOutButton")}</Text>`
- `mobile/features/glucose/components/CareSettingRows.tsx:42` — `<View className={ˋmin-h-setting-row-min flex-row flex-wrap items-center gap-md border-b border-border px-lg py-md ${getToneClassName(tone)}ˋ} style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>`
- `mobile/features/glucose/components/CareSettingRows.tsx:43` — `<View className="size-avatar-md shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: ˋ${accentColor}18ˋ }}>`
- `mobile/features/glucose/components/CareSettingRows.tsx:47` — `<View className="min-w-0 flex-1 basis-1/2 gap-xs">`
- `mobile/features/glucose/components/CareSettingRows.tsx:49` — `<Text variant="small" weight="black" className="max-w-full shrink">{label}</Text>`
- `mobile/features/glucose/components/CareSettingRows.tsx:50` — `{status ? <Text variant="caption" weight="extrabold" tone="muted" className="max-w-full shrink">{status}</Text> : null}`
- `mobile/features/glucose/components/CareSettingRows.tsx:55` — `<View className="min-h-touch-compact shrink-0 items-center justify-center">`
- `mobile/features/glucose/components/CareSettingRows.tsx:93` — `<View className="size-avatar-md shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: ˋ${accentColor}18ˋ }}>`
- `mobile/features/glucose/components/CareSettingRows.tsx:97` — `<View className="min-w-0 flex-1 basis-1/2 gap-xs">`
- `mobile/features/glucose/components/CareSettingRows.tsx:99` — `<Text variant="small" weight="black" className="max-w-full shrink">{label}</Text>`
- `mobile/features/glucose/components/CareSettingRows.tsx:100` — `<Text variant="caption" weight="extrabold" tone="muted" className="max-w-full shrink">{status}</Text>`
- `mobile/features/glucose/components/GlucoseDateTimePickers.tsx:20` — `<Pressable accessibilityRole="button" accessibilityLabel={t("common:calendar.previousMonthLabel")} onPress={previousMonth} className="size-touch-compact shrink-0 items-center justify-center"><CaretLeftIcon size={sizing["…`
- `mobile/features/glucose/components/GlucoseDateTimePickers.tsx:21` — `<Text variant="small" weight="bold" className="min-w-0 flex-1 text-center">{calendar.label}</Text>`
- `mobile/features/glucose/components/GlucoseDateTimePickers.tsx:22` — `<Pressable accessibilityRole="button" accessibilityLabel={t("common:calendar.nextMonthLabel")} onPress={nextMonth} className="size-touch-compact shrink-0 items-center justify-center"><CaretRightIcon size={sizing["icon-md…`
- `mobile/features/glucose/components/GlucoseDateTimePickers.tsx:25` — `{(["common:calendar.mondayLabel", "common:calendar.tuesdayLabel", "common:calendar.wednesdayLabel", "common:calendar.thursdayLabel", "common:calendar.fridayLabel", "common:calendar.saturdayLabel", "common:calendar.sunday…`
- `mobile/features/glucose/components/GlucoseDateTimePickers.tsx:33` — `<Text variant="small" weight={selected === day.date ? "bold" : "regular"} tone={selected === day.date ? "inverse" : "default"} constrained>{day.day}</Text>`
- `mobile/features/glucose/components/GlucoseDateTimePickers.tsx:35` — `) : <View key={ˋblank-${index}ˋ} className="min-h-touch-compact" style={calendarCellStyle} />)}`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:66` — `<View ref={registerField?.("dateInput")} collapsable={false} className="min-w-0 max-w-full grow shrink-0">`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:68` — `<View className="min-h-input flex-row items-center rounded-md border border-border bg-surface">`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:69` — `<TextInput accessibilityLabel={t("glucose:entry.dateInputLabel")} accessibilityHint={t("glucose:entry.dateHint")} placeholder={t("glucose:entry.datePlaceholder")} onChangeText={form.changeDate} onBlur={onDateBlur} classN…`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:70` — `<Pressable accessibilityRole="button" accessibilityLabel={t("glucose:entry.calendarLabel")} onPress={form.openCalendar} className="size-touch-compact shrink-0 items-center justify-center"><CalendarBlankIcon size={sizing[…`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:75` — `<View ref={registerField?.("timeInput")} collapsable={false} className="min-w-0 max-w-full grow shrink-0">`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:77` — `<View className="min-h-input flex-row items-center rounded-md border border-border bg-surface">`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:79` — `<Pressable accessibilityRole="button" accessibilityLabel={t("glucose:entry.clockLabel")} onPress={form.openClock} className="size-touch-compact shrink-0 items-center justify-center"><ClockIcon size={sizing["icon-sm"]} co…`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:89` — `{form.tagsError ? <View className="mb-sm"><Text accessibilityLiveRegion="polite" className="text-caption text-danger">{t("glucose:entry.tagsErrorMessage", { error: form.tagsError })}</Text><Pressable accessibilityRole="b…`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:93` — `<Pressable key={tag.toLowerCase()} accessibilityRole="button" accessibilityLabel={t("glucose:entry.tagLabel", { name: tag })} accessibilityState={{ selected }} onPress={() => form.toggleTag(tag)} className={ˋmin-h-touch-…`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:99` — `<Pressable accessibilityRole="button" accessibilityLabel={t("glucose:entry.moreTagsLabel")} accessibilityState={{ expanded: form.tagPickerOpen }} onPress={form.openTagPicker} className="min-h-touch-compact flex-row items…`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:107` — `<Pressable accessibilityRole="button" accessibilityLabel={t("glucose:entry.notesToggleLabel")} accessibilityState={{ expanded: form.notesOpen }} onPress={form.toggleNotes} className="min-h-touch-compact flex-row items-ce…`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:112` — `{form.notesOpen ? <TextInput accessibilityLabel={t("glucose:entry.notesInputLabel")} multiline onChangeText={form.changeNote} placeholder={t("glucose:entry.notesPlaceholder")} className="mt-md min-h-notes-min rounded-md …`
- `mobile/features/glucose/components/GlucoseHistoryRow.tsx:26` — `<Pressable accessibilityRole="button" accessibilityLabel={readOnly ? t("glucose:details.viewReadingLabel", { id: measurement.id }) : t("glucose:details.editReadingLabel", { id: measurement.id })} onPress={onPress} classN…`
- `mobile/features/glucose/components/GlucoseHistoryRow.tsx:27` — `<Text variant="body" weight="bold" tone="muted" constrained className="max-w-full shrink pt-sm" style={{ fontVariant: ["tabular-nums"] }}>{formatTime(measurement.measuredAt)}</Text>`
- `mobile/features/glucose/components/GlucoseHistoryRow.tsx:28` — `<View className="min-w-0 flex-1 basis-2/3 flex-row items-stretch gap-xs">`
- `mobile/features/glucose/components/GlucoseHistoryRow.tsx:29` — `<View className="w-3xl shrink-0 items-center">`
- `mobile/features/glucose/components/GlucoseHistoryRow.tsx:30` — `<View className="size-icon-hero shrink-0 items-center justify-center rounded-full bg-glucose-icon-surface">`
- `mobile/features/glucose/components/GlucoseHistoryRow.tsx:34` — `{showLine ? <View className="flex-1 bg-border" style={{ width: StyleSheet.hairlineWidth }} /> : null}`
- `mobile/features/glucose/components/GlucoseHistoryRow.tsx:36` — `<View className="min-h-5xl min-w-0 flex-1 gap-xs border-b border-border pb-md pt-sm" style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>`
- `mobile/features/glucose/components/GlucoseHistoryRow.tsx:37` — `<Text variant="small" weight="black" constrained>`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:49` — `{onRetry ? <Pressable accessibilityRole="button" onPress={onRetry} disabled={loading} className="min-h-touch-compact justify-center">`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:64` — `<View className="min-w-0 flex-1">`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:66` — `<Text variant="metric" constrained weight="black">`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:69` — `<Text variant="body-lg" weight="bold" tone="muted" constrained>{preferredUnit}</Text>`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:73` — `<View className="size-sm shrink-0 rounded-full" style={{ backgroundColor: statusColor }} />`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:74` — `<Text variant="body" weight="extrabold" className="min-w-0 flex-1" style={{ color: statusColor }}>`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:79` — `<Text variant="caption" weight="bold" tone="muted" constrained>{t("glucose:summary.targetLabel", { range: formatGlucoseTarget(preferredUnit, target) })}</Text>`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:89` — `<View className="size-icon-xl shrink-0 items-center justify-center rounded-full bg-danger/20">`
- `mobile/features/glucose/components/GlucoseTagDialog.tsx:19` — `<Text accessibilityRole="header" variant="dialog-title" className="min-w-0 flex-1">{title}</Text>`
- `mobile/features/glucose/components/GlucoseTagDialog.tsx:20` — `<Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.closeDialogLabel")} onPress={picker.cancelDialog} className="size-touch-compact shrink-0 items-center justify-center"><XIcon size={sizing["icon-md…`
- `mobile/features/glucose/components/GlucoseTagDialog.tsx:30` — `<TextInput accessibilityLabel={t("glucose:tags.nameInputLabel")} autoFocus maxLength={40} allowFontScaling maxFontSizeMultiplier={fontScaling.constrainedMax} onChangeText={picker.changeName} onSubmitEditing={picker.revie…`
- `mobile/features/glucose/components/GlucoseTagDialog.tsx:43` — `{dialog.kind === "blocked" ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.acknowledgeLabel")} onPress={picker.cancelDialog} className="min-h-touch items-center justify-center rounded-md bg-pr…`
- `mobile/features/glucose/components/GlucoseTagDialog.tsx:44` — `<Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.cancelLabel")} onPress={picker.cancelDialog} className="min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md border border-…`
- `mobile/features/glucose/components/GlucoseTagDialog.tsx:45` — `<Pressable accessibilityRole="button" accessibilityLabel={dialog.kind === "create" ? t("glucose:tags.createLabel") : dialog.kind === "edit" ? t("glucose:tags.reviewLabel") : dialog.kind === "rename" ? t("glucose:tags.ren…`
- `mobile/features/glucose/components/GlucoseTagDialog.tsx:46` — `<Text variant="small" weight="bold" tone="inverse" constrained className="text-center">{dialog.kind === "create" ? t("common:actions.save") : dialog.kind === "edit" ? t("glucose:tags.saveChangesButton") : dialog.kind ===…`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:21` — `<View accessibilityViewIsModal className="w-full max-w-dialog overflow-hidden rounded-dialog border border-border bg-surface" style={{ maxHeight: "85%" }}>`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:26` — `<Text accessibilityRole="header" variant="dialog-title" className="min-w-0 flex-1">{t("glucose:tags.pickerTitle")}</Text>`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:27` — `<Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.closePickerLabel")} onPress={picker.close} className="size-touch-compact shrink-0 items-center justify-center"><XIcon size={sizing["icon-md"]} col…`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:30` — `<View className="mb-md min-h-touch flex-row items-center gap-sm rounded-md border border-border bg-surface px-md">`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:32` — `<TextInput accessibilityLabel={t("glucose:tags.searchLabel")} autoCapitalize="none" autoCorrect={false} placeholder={t("glucose:tags.searchPlaceholder")} placeholderTextColor={colors.disabled} allowFontScaling maxFontSiz…`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:33` — `{picker.query ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.clearSearchLabel")} onPress={picker.clearQuery} className="size-touch-compact shrink-0 items-center justify-center"><XIcon size={s…`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:38` — `<View key={id} className={ˋmb-sm min-h-5xl flex-row items-center rounded-md border px-sm ${checked ? "border-primary bg-surface-muted" : "border-border bg-surface"}ˋ}>`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:39` — `<Pressable accessibilityRole="checkbox" accessibilityLabel={t("glucose:tags.selectLabel", { name: label })} accessibilityState={{ checked }} onPress={() => picker.toggleTag(id)} className="min-h-5xl min-w-0 flex-1 flex-r…`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:41` — `<View className="min-w-0 flex-1">`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:46` — `{allowManagement ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.editLabel", { name: label })} onPress={() => picker.beginEdit(id)} className="size-touch-compact shrink-0 items-center justify-…`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:47` — `{allowManagement ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.deleteActionLabel", { name: label })} onPress={() => picker.beginDelete(id)} className="size-touch-compact shrink-0 items-cente…`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:56` — `{picker.canCreate ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.createButtonLabel")} onPress={picker.beginCreate} className="mt-md min-h-touch flex-row items-center gap-sm rounded-md border …`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:59` — `<Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.applyLabel")} onPress={picker.applySelection} className="min-h-touch items-center justify-center rounded-md bg-primary px-md py-sm"><Text variant=…`
- `mobile/features/glucose/components/GlucoseTargetScreen.tsx:92` — `<View className="mb-lg min-w-0 flex-1 gap-sm">`
- `mobile/features/glucose/components/GlucoseTargetScreen.tsx:94` — `<TextInput accessibilityLabel={t("glucose:target.lowerInputLabel")} editable={!saving} inputMode="decimal" keyboardType="decimal-pad" allowFontScaling maxFontSizeMultiplier={fontScaling.constrainedMax} className="min-h-i…`
- `mobile/features/glucose/components/GlucoseTargetScreen.tsx:96` — `<View className="mb-lg min-w-0 flex-1 gap-sm">`
- `mobile/features/glucose/components/GlucoseTargetScreen.tsx:98` — `<TextInput accessibilityLabel={t("glucose:target.upperInputLabel")} editable={!saving} inputMode="decimal" keyboardType="decimal-pad" allowFontScaling maxFontSizeMultiplier={fontScaling.constrainedMax} className="min-h-i…`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx:90` — `<View testID="glucose-trend-viewport" className="w-full min-w-0"`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx:98` — `{strings.map((text) => <Text key={text} testID={ˋglucose-chart-measure-${text}ˋ} variant="caption" weight="bold" constrained numberOfLines={1} style={{ maxWidth: plotWidth }}`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx:109` — `<View testID="glucose-trend-plot" style={{ width: canvasWidth, height: canvasHeight }}>`
- `mobile/features/glucose/components/GlucoseUnitDropdown.tsx:17` — `<View className="relative max-w-full">`
- `mobile/features/glucose/components/GlucoseUnitDropdown.tsx:26` — `<Text variant="small" weight="bold" constrained className="min-w-0 shrink">{value}</Text>`
- `mobile/features/glucose/components/GlucoseUnitDropdown.tsx:38` — `<Text variant="small" weight={selected ? "bold" : "regular"} tone={selected ? "primary" : "default"} constrained className="min-w-0 shrink">{unit}</Text>`
- `mobile/features/glucose/components/GlucoseUnitSelector.tsx:25` — `<Text variant="body-lg" weight="bold" tone={unit === value ? "inverse" : "default"} constrained className="text-center">{unit}</Text>`
- `mobile/features/glucose/components/HistoryScreen.tsx:45` — `<Text variant="body" weight="extrabold" tone="primary" className="min-w-0 flex-1 border-b-tab-indicator border-primary pb-md text-center">{t("navigation:screens.historyTab")}</Text>`
- `mobile/features/glucose/components/HistoryScreen.tsx:46` — `<Text variant="body" weight="extrabold" tone="muted" className="min-w-0 flex-1 pb-md text-center opacity-placeholder">{t("navigation:screens.trendsTab")}</Text>`
- `mobile/features/glucose/components/HistoryScreen.tsx:47` — `<Text variant="body" weight="extrabold" tone="muted" className="min-w-0 flex-1 pb-md text-center opacity-placeholder">{t("navigation:screens.reportsTab")}</Text>`
- `mobile/features/glucose/components/HistoryScreen.tsx:51` — `<View className="min-h-touch-compact max-w-full flex-row items-center gap-sm rounded-full border border-border bg-surface px-md py-sm opacity-placeholder">`
- `mobile/features/glucose/components/HistoryScreen.tsx:53` — `<Text variant="body" weight="extrabold" constrained className="min-w-0 shrink">{isRemote ? t("glucose:history.allDatesLabel") : t("common:dates.todayLabel")}</Text>`
- `mobile/features/glucose/components/HistoryScreen.tsx:76` — `<Text variant="small" weight="bold" tone="primary" constrained>{historyFetching ? t("glucose:history.refreshingButton") : t("glucose:history.refreshButton")}</Text>`
- `mobile/features/glucose/components/HistoryScreen.tsx:113` — `<Text variant="small" weight="bold" tone="primary" constrained className="text-center">{historyLoadingMore ? t("glucose:history.loadingButton") : t("glucose:history.loadMoreButton")}</Text>`
- `mobile/features/glucose/components/RemoteGlucoseDetails.tsx:26` — `<Text variant="headline" constrained>{formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}</Text>`
- `mobile/features/glucose/components/RemoteGlucoseDetails.tsx:35` — `<Pressable accessibilityRole="button" accessibilityLabel={t("glucose:details.closeLabel")} onPress={() => router.back()} className="min-h-touch-compact items-center justify-center">`
- `mobile/features/glucose/components/RemoteGlucoseDetails.tsx:36` — `<Text variant="small" weight="bold" tone="primary" constrained>{t("common:actions.back")}</Text>`
- `mobile/features/glucose/components/details/GlucoseDetailsActions.tsx:26` — `<Text variant="small" weight="bold" tone="muted" constrained className="min-w-0 shrink text-center">{t("glucose:details.discardButton")}</Text>`
- `mobile/features/glucose/components/details/GlucoseDetailsActions.tsx:28` — `<View className="min-w-0 flex-1 basis-1/2">`
- `mobile/features/glucose/components/details/GlucoseDetailsFooter.tsx:26` — `<Text variant="body-lg" weight="extrabold" tone="danger" constrained className="text-center">{deleting ? t("glucose:details.deletingButton") : t("glucose:details.deleteButton")}</Text>`
- `mobile/features/glucose/components/details/GlucoseDetailsHeader.tsx:12` — `<View className="size-avatar-lg shrink-0 items-center justify-center rounded-full bg-surface-muted">`
- `mobile/features/glucose/components/details/GlucoseDetailsHeader.tsx:15` — `<View className="min-w-0 flex-1">`
- `mobile/features/glucose/components/details/GlucoseReadingSection.tsx:54` — `<View className="z-30 max-w-full self-center">`
- `mobile/features/glucose/components/details/GlucoseTrendSection.tsx:46` — `<Text variant="caption" weight="bold" tone="primary" constrained className="text-center">{t("glucose:trend.serverActionButton")}</Text>`
- `mobile/features/history/components/HistoryDateFilter.tsx:14` — `<Pressable accessibilityRole="button" accessibilityLabel={t("history:filters.dateLabel")} accessibilityState={{ expanded: filters.menuOpen }} onPress={filters.openMenu} className="min-h-touch-compact max-w-full flex-row …`
- `mobile/features/history/components/HistoryDateFilter.tsx:16` — `<Text variant="body" weight="extrabold" constrained className="min-w-0 shrink">{filters.dateLabel}</Text>`
- `mobile/features/history/components/HistoryDateFilter.tsx:25` — `<View accessibilityViewIsModal className="w-full max-w-dialog-sm overflow-hidden rounded-dialog border border-border bg-surface" style={{ maxHeight: "85%" }}>`
- `mobile/features/history/components/HistoryDateFilter.tsx:29` — `{filters.dateOptions.map(({ value: option, label }) => <Pressable key={option} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: filters.selectedDateOption === option }} onPress={() => f…`
- `mobile/features/history/components/HistoryDateFilter.tsx:30` — `<Text variant="small" weight={filters.selectedDateOption === option ? "bold" : "regular"} tone={filters.selectedDateOption === option ? "primary" : "default"} constrained className="min-w-0 shrink">{label}</Text>`
- `mobile/features/history/components/HistoryDateFilter.tsx:33` — `<Pressable accessibilityRole="button" accessibilityLabel={t("history:filters.closeLabel")} onPress={filters.closeMenu} className="mt-md min-h-touch-compact items-center justify-center px-md py-sm"><Text variant="small" w…`
- `mobile/features/history/components/HistoryDateFilter.tsx:38` — `<TextInput accessibilityLabel={field === "start" ? t("history:filters.startInputLabel") : t("history:filters.endInputLabel")} accessibilityHint={t("history:filters.dateHint")} placeholder={t("history:filters.datePlacehol…`
- `mobile/features/history/components/HistoryDateFilter.tsx:39` — `<Pressable accessibilityRole="button" accessibilityLabel={field === "start" ? t("history:filters.startCalendarLabel") : t("history:filters.endCalendarLabel")} onPress={() => filters.openCalendar(field)} className="size-t…`
- `mobile/features/history/components/HistoryDateFilter.tsx:45` — `<Pressable accessibilityRole="button" accessibilityLabel={t("history:filters.cancelLabel")} onPress={filters.cancelRange} className="min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md bg-surface-…`
- `mobile/features/history/components/HistoryDateFilter.tsx:46` — `<Pressable accessibilityRole="button" accessibilityLabel={t("history:filters.applyLabel")} onPress={filters.applyRange} className="min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md bg-primary px…`
- `mobile/features/medications/components/AddMedicationScreen.tsx:79` — `<View className="min-w-0 flex-1 basis-1/3">`
- `mobile/features/medications/components/AddMedicationScreen.tsx:87` — `<View className="min-w-0 flex-1 basis-1/3">`
- `mobile/features/medications/components/AddMedicationScreen.tsx:112` — `<View className="min-w-0 flex-1 basis-1/3">`
- `mobile/features/medications/components/AddMedicationScreen.tsx:120` — `<View className="min-w-0 flex-1 basis-1/3">`
- `mobile/features/medications/components/AddMedicationScreen.tsx:138` — `<View className="min-w-0 flex-1 basis-1/3"><PrimaryButton label={t("common:actions.next")} onPress={goToSchedule} /></View>`
- `mobile/features/medications/components/AddMedicationScreen.tsx:139` — `<View className="min-w-0 flex-1 basis-1/3"><PrimaryButton`
- `mobile/features/medications/components/EditMedicationScreen.tsx:71` — `<View className="min-w-0 flex-1 basis-1/3">`
- `mobile/features/medications/components/EditMedicationScreen.tsx:79` — `<View className="min-w-0 flex-1 basis-1/3">`
- `mobile/features/medications/components/EditMedicationScreen.tsx:99` — `<View className="min-w-0 flex-1 basis-1/3">`
- `mobile/features/medications/components/EditMedicationScreen.tsx:107` — `<View className="min-w-0 flex-1 basis-1/3">`
- `mobile/features/medications/components/EditMedicationScreen.tsx:125` — `<View className="min-w-0 flex-1 basis-1/3"><PrimaryButton label={t("common:actions.next")} onPress={goToSchedule} /></View>`
- `mobile/features/medications/components/EditMedicationScreen.tsx:126` — `<View className="min-w-0 flex-1 basis-1/3"><PrimaryButton`
- `mobile/features/medications/components/LogMedicationScreen.tsx:88` — `<View className="min-h-button min-w-button shrink-0 p-xs items-center justify-center rounded-md border bg-surface-muted" style={{ borderColor: medication.accentColor, borderWidth: StyleSheet.hairlineWidth }}>`
- `mobile/features/medications/components/LogMedicationScreen.tsx:91` — `<View className="min-w-0 flex-1 basis-1/2 gap-xs">`
- `mobile/features/medications/components/LogMedicationScreen.tsx:98` — `<View className="min-w-0 max-w-full grow shrink" style={{ flexBasis: timeFieldBasis }}>`
- `mobile/features/medications/components/LogMedicationScreen.tsx:101` — `<View className="min-w-0 max-w-full grow shrink" style={{ flexBasis: timeFieldBasis }}>`
- `mobile/features/medications/components/LogMedicationScreen.tsx:153` — `<Text variant="body-lg" weight="extrabold" tone="danger" constrained className="text-center">{t("common:actions.delete")}</Text>`
- `mobile/features/medications/components/MedicationChoiceControls.tsx:22` — `<Text variant="small" weight="extrabold" tone={selected ? "primary" : "default"} constrained className="text-center">`
- `mobile/features/medications/components/MedicationChoiceControls.tsx:57` — `<Text variant="body" weight="bold" constrained className="min-w-0 flex-1" style={value ? undefined : { color: colors.disabled }}>`
- `mobile/features/medications/components/MedicationChoiceControls.tsx:60` — `{trailing ? <View className="shrink-0">{trailing}</View> : null}`
- `mobile/features/medications/components/MedicationDetailsScreen.tsx:51` — `<View className="min-h-button min-w-button shrink-0 p-xs items-center justify-center rounded-md border bg-surface-muted" style={{ borderColor: medication.accentColor, borderWidth: StyleSheet.hairlineWidth }}>`
- `mobile/features/medications/components/MedicationDetailsScreen.tsx:54` — `<View className="min-w-0 flex-1 basis-1/2 gap-xs">`
- `mobile/features/medications/components/MedicationForm.tsx:39` — `<Text variant="page-title" weight="black" className="min-w-0 flex-1">{title}</Text>`
- `mobile/features/medications/components/MedicationForm.tsx:71` — `{time && props.editable !== false ? <Pressable accessibilityRole="button" accessibilityLabel={t("medications:form.openClockLabel", { label })} onPress={() => setClockOpen(true)} className="size-touch-compact shrink-0 ite…`
- `mobile/features/medications/components/MedicationForm.tsx:72` — `{trailing ? <View className="ml-sm shrink-0">{trailing}</View> : null}`
- `mobile/features/medications/components/MedicationForm.tsx:87` — `<Text variant="small" weight="bold" tone="muted" className="min-w-0 flex-1 basis-1/3">{label}</Text>`
- `mobile/features/medications/components/MedicationForm.tsx:88` — `<Text variant="small" weight="extrabold" className="min-w-0 flex-1 basis-1/3 text-right">{value}</Text>`
- `mobile/features/medications/components/MedicationForm.tsx:114` — `<Text variant="small" weight="extrabold" tone={isSelected ? "inverse" : "muted"} constrained className="text-center">`
- `mobile/features/medications/components/MedicationForm.tsx:143` — `<View className={ˋsize-icon-md shrink-0 items-center justify-center rounded-sm border-2 ${enabled ? "border-primary bg-primary" : "border-text-muted bg-surface"}ˋ}>`
- `mobile/features/medications/components/MedicationForm.tsx:146` — `<Text variant="small" weight="extrabold" className="min-w-0 flex-1">{label}</Text>`
- `mobile/features/medications/components/MedicationRows.tsx:41` — `<Text variant="small" weight="extrabold" tone="inverse" constrained className="text-center">{t("medications:log.submitButton")}</Text>`
- `mobile/features/medications/components/MedicationRows.tsx:83` — `<View className="max-w-full items-center justify-center rounded-full border border-accent bg-surface px-md py-sm" style={{ borderWidth: StyleSheet.hairlineWidth }}>`
- `mobile/features/medications/components/MedicationRows.tsx:84` — `<Text variant="caption" weight="extrabold" constrained className="text-center" style={{ color: colors.accent }}>{t("medications:status.takenLabel")}</Text>`
- `mobile/features/medications/components/MedicationRows.tsx:94` — `<Text variant="small" weight="extrabold" tone="inverse" constrained className="text-center">{t("medications:log.submitButton")}</Text>`
- `mobile/features/medications/components/MedicationRows.tsx:120` — `<View className="size-avatar-sm shrink-0 items-center justify-center rounded-full border" style={{ borderColor: accentColor }}>{icon}</View>`
- `mobile/features/medications/components/MedicationRows.tsx:121` — `<Text variant="body" weight="extrabold" className="min-w-0 flex-1">{label}</Text>`
- `mobile/features/medications/components/MedicationRows.tsx:147` — `<View className={ˋh-sm rounded-xs ${index === activeIndex ? "w-lg bg-primary" : "w-sm bg-border"}ˋ} />`
- `mobile/features/medications/components/MedicationScheduleControls.tsx:17` — `<View className="min-h-icon-hero min-w-icon-hero shrink-0 items-center justify-center rounded-full bg-surface-muted px-sm py-xs">`
- `mobile/features/medications/components/MedicationScheduleControls.tsx:18` — `<Text variant="body" weight="black" tone="primary" constrained>{number}</Text>`
- `mobile/features/medications/components/MedicationScheduleControls.tsx:20` — `<Text variant="small" weight="black" className="min-w-0 flex-1">{title}</Text>`
- `mobile/features/medications/components/MedicationScheduleControls.tsx:51` — `<View key={ˋ${day}-${dayIndex}ˋ} className="min-h-icon-md min-w-icon-md items-center justify-center rounded-full bg-primary px-xs py-xs">`
- `mobile/features/medications/components/MedicationScheduleControls.tsx:52` — `<Text variant="caption" weight="black" tone="inverse" constrained>{day}</Text>`
- `mobile/features/medications/components/MedicationScheduleControls.tsx:58` — `<View className="min-w-0 flex-1 basis-1/3">`
- `mobile/features/medications/components/MedicationScheduleControls.tsx:61` — `<View className="min-w-0 flex-1 basis-1/3">`
- `mobile/features/medications/components/MedicationScheduleScreen.tsx:147` — `<View className="min-w-0 flex-1 basis-1/3"><PrimaryButton label={t("common:actions.next")} onPress={goToSummary} /></View>`
- `mobile/features/medications/components/MedicationScheduleScreen.tsx:148` — `<View className="min-w-0 flex-1 basis-1/3"><PrimaryButton`
- `mobile/features/medications/components/MedicationSearchControls.tsx:23` — `<View className="min-h-input w-full flex-row items-center gap-sm rounded-full border border-border bg-surface-muted px-lg">`
- `mobile/features/medications/components/MedicationSearchControls.tsx:63` — `<View className="size-avatar-md shrink-0 items-center justify-center rounded-full bg-primary">`
- `mobile/features/medications/components/MedicationSearchControls.tsx:64` — `<Text variant="small" weight="black" tone="inverse" constrained>{item.name.slice(0, 1).toUpperCase()}</Text>`
- `mobile/features/medications/components/MedicationSearchControls.tsx:66` — `<View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-xs">`
- `mobile/features/medications/components/MedicationSearchControls.tsx:67` — `<Text variant="small" weight="extrabold" className="max-w-full shrink">{item.name}</Text>`
- `mobile/features/medications/components/MedicationSearchControls.tsx:68` — `<View className="max-w-full rounded-full bg-surface-muted px-md py-xs">`
- `mobile/features/medications/components/MedicationSummaryControls.tsx:12` — `<View className="min-w-0 flex-1 basis-1/3 gap-sm rounded-md border border-border bg-surface-muted p-md">`
- `mobile/features/medications/components/MedicationSummaryControls.tsx:28` — `<View className="size-icon-lg shrink-0 items-center justify-center">{icon}</View>`
- `mobile/features/medications/components/MedicationSummaryControls.tsx:29` — `<View className="min-w-0 flex-1">`
- `mobile/features/medications/components/MedicationSummaryControls.tsx:39` — `<View className="max-w-full rounded-full bg-accent px-md py-sm">`
- `mobile/features/medications/components/MedicationSummaryControls.tsx:40` — `<Text variant="caption" weight="black" tone="inverse" constrained>{label}</Text>`
- `mobile/features/medications/components/MedicationSummaryScreen.tsx:65` — `<View className="min-h-button min-w-button shrink-0 p-xs items-center justify-center rounded-md border bg-surface-muted" style={{ borderColor: accentColor, borderWidth: StyleSheet.hairlineWidth }}>`
- `mobile/features/medications/components/MedicationSummaryScreen.tsx:68` — `<View className="min-w-0 flex-1 basis-1/3">`
- `mobile/features/medications/components/MedicationSummaryScreen.tsx:84` — `<View className="mt-xl min-h-button flex-row flex-wrap items-center justify-between gap-sm py-sm rounded-md bg-surface-muted px-lg">`
- `mobile/features/medications/components/MedicationSummaryScreen.tsx:91` — `<View className="min-w-0 flex-1 basis-1/3"><PrimaryButton`
- `mobile/features/medications/components/MedicationSummaryScreen.tsx:95` — `<View className="min-w-0 flex-1 basis-1/3"><PrimaryButton`
- `mobile/features/medications/components/MedicationsScreen.tsx:88` — `<View className="size-avatar-lg shrink-0 items-center justify-center rounded-full bg-surface-muted">`
- `mobile/features/medications/components/MedicationsScreen.tsx:91` — `<View className="min-w-0 flex-1 basis-1/2 gap-xs">`
- `mobile/features/medications/components/ReminderSettingsScreen.tsx:50` — `<View className="min-w-0 flex-1 basis-1/3">`
- `mobile/features/medications/components/ReminderSettingsScreen.tsx:95` — `<Text variant="body" weight="extrabold" className="max-w-full shrink">{label}</Text>`
- `mobile/features/medications/components/ReminderSettingsScreen.tsx:96` — `<Text variant="body" weight="black" className="max-w-full shrink">{formatClockTime(value)}</Text>`
- `mobile/features/today/components/DashboardMetricTile.tsx:34` — `<View className="min-h-xxl flex-row flex-wrap items-baseline gap-xs">`
- `mobile/features/today/components/DashboardMetricTile.tsx:39` — `<View className="mt-auto h-progress-track overflow-hidden rounded-xs bg-surface-muted">`
- `mobile/features/today/components/TodayHeader.tsx:32` — `<View className="min-w-0 flex-1 pr-md">`
- `mobile/features/today/components/TodayHeader.tsx:33` — `<View className="relative z-20 mb-md max-w-full self-start">`
- `mobile/features/today/components/TodayHeader.tsx:43` — `<Text variant="small" weight="extrabold" constrained className="min-w-0 shrink">{t("today:header.menuTitle")}</Text>`
- `mobile/features/today/components/TodayHeader.tsx:58` — `<Text variant="body" weight="extrabold" constrained className="min-w-0 flex-1">{t(labelKey)}</Text>`
- `mobile/features/today/components/TodayHeader.tsx:75` — `<View className="absolute right-sm top-sm size-md rounded-full border-2 border-background bg-danger" />`
- `mobile/features/today/components/TodayInsightCard.tsx:19` — `<View className="min-w-0 flex-1 basis-2/3">`
- `mobile/features/today/components/TodayInsightCard.tsx:29` — `<Text variant="small" weight="extrabold" tone="primary" constrained className="min-w-0 shrink">{t("today:insight.openButton")}</Text>`
- `mobile/features/today/components/TodayInsightCard.tsx:33` — `<View className="size-avatar-xl shrink-0 items-center justify-center rounded-full bg-surface">`
- `mobile/features/today/components/TodayLogSection.tsx:23` — `<Text variant="section-title" weight="black" className="max-w-full shrink">{t("today:log.title")}</Text>`
- `mobile/features/today/components/TodayLogSection.tsx:30` — `<Text variant="body-lg" weight="black" tone="primary" constrained>{t("today:log.historyButton")}</Text>`
- `mobile/features/today/components/TodayLogSection.tsx:63` — `<View className="size-button shrink-0 items-center justify-center rounded-md bg-surface-muted">`
- `mobile/features/today/components/TodayLogSection.tsx:66` — `<View className="min-w-0 flex-1 basis-1/2 gap-xs">`
- `mobile/features/today/components/TodayLogSection.tsx:67` — `<Text variant="body-lg" weight="black" constrained>`
- `mobile/features/today/components/TodayLogSection.tsx:90` — `<View className="size-button shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-muted">`
- `mobile/features/today/components/TodayLogSection.tsx:93` — `<View className="min-w-0 flex-1 basis-1/2 gap-xs">`
- `mobile/features/today/components/TodayNextUpCard.tsx:23` — `<View className="size-icon-lg shrink-0 items-center justify-center">`
- `mobile/features/today/components/TodayNextUpCard.tsx:26` — `<View className="min-w-0 flex-1 basis-1/3">`
- `mobile/features/today/components/TodayNextUpCard.tsx:30` — `<View className="max-w-full flex-row items-center gap-xs">`
- `mobile/features/today/components/TodayNextUpCard.tsx:31` — `<Text variant="small" weight="bold" tone="muted" constrained className="min-w-0 shrink">{t("today:nextReminder.relativeTime")}</Text>`
- `mobile/features/trends/components/GlucoseScatterPlot.tsx:18` — `<Pressable accessibilityRole="button" accessibilityLabel={t("trends:chart.broadenButton")} onPress={model.broadenRange} className="mt-md min-h-touch items-center justify-center rounded-md bg-surface-muted"><Text variant=…`
- `mobile/features/trends/components/GlucoseScatterPlot.tsx:31` — `<View testID="scatter-viewport" onLayout={onLayout} className="w-full min-w-0" style={{ position: "relative", height: layout.height }}>`
- `mobile/features/trends/components/GlucoseScatterPlot.tsx:63` — `<Pressable accessibilityRole="button" accessibilityLabel={t("trends:chart.previousPointLabel")} onPress={model.previousPoint} className="min-h-touch-compact min-w-touch-compact items-center justify-center rounded-md bg-s…`
- `mobile/features/trends/components/GlucoseScatterPlot.tsx:64` — `<Text variant="small" tone="muted" className="min-w-0 shrink text-center">{model.selected ? t("trends:chart.positionLabel", { position: model.selectedIndex + 1, count: model.summary.count }) : t("trends:chart.browsePromp…`
- `mobile/features/trends/components/GlucoseScatterPlot.tsx:65` — `<Pressable accessibilityRole="button" accessibilityLabel={t("trends:chart.nextPointLabel")} onPress={model.nextPoint} className="min-h-touch-compact min-w-touch-compact items-center justify-center rounded-md bg-surface-m…`
- `mobile/features/trends/components/TrendsContextComparison.tsx:13` — `<View className="min-w-0 flex-1">`
- `mobile/features/trends/components/TrendsContextComparison.tsx:22` — `<View className="shrink items-end gap-sm">`
- `mobile/features/trends/components/TrendsContextComparison.tsx:29` — `<Text testID={ˋcontext-change-${row.key}ˋ} variant="small" weight={row.level === 3 ? "semibold" : "regular"} tone="muted" className="shrink text-right">{model.formatDifference(row.difference, false)}</Text>`
- `mobile/features/trends/components/TrendsDateFilter.tsx:14` — `<Pressable accessibilityRole="button" accessibilityLabel={t("trends:filters.dateLabel")} accessibilityState={{ expanded: filters.menuOpen }} onPress={filters.openMenu} className="min-h-input shrink flex-row items-center …`
- `mobile/features/trends/components/TrendsDateFilter.tsx:16` — `<Text variant="section-title" weight="semibold" constrained className="min-w-0 shrink">{filters.dateLabel}</Text>`
- `mobile/features/trends/components/TrendsDateFilter.tsx:26` — `<View accessibilityViewIsModal className="w-full max-w-dialog-sm overflow-hidden rounded-dialog border border-border bg-surface" style={{ maxHeight: "85%" }}>`
- `mobile/features/trends/components/TrendsDateFilter.tsx:30` — `{filters.dateOptions.map(({ value: option, label }) => <Pressable key={option} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: filters.range.kind === option }} onPress={() => filters.s…`
- `mobile/features/trends/components/TrendsDateFilter.tsx:31` — `<Text variant="body-lg" weight={filters.range.kind === option ? "bold" : "regular"} tone={filters.range.kind === option ? "primary" : "default"} constrained className="min-w-0 shrink">{label}</Text>`
- `mobile/features/trends/components/TrendsDateFilter.tsx:34` — `<Pressable accessibilityRole="button" accessibilityLabel={t("trends:filters.closeLabel")} onPress={filters.closeMenu} className="mt-md min-h-touch-compact items-center justify-center"><Text variant="body-lg" weight="bold…`
- `mobile/features/trends/components/TrendsDateFilter.tsx:39` — `<TextInput accessibilityLabel={field === "start" ? t("trends:filters.startInputLabel") : t("trends:filters.endInputLabel")} accessibilityHint={t("trends:filters.dateHint")} placeholder={t("trends:filters.datePlaceholder"…`
- `mobile/features/trends/components/TrendsDateFilter.tsx:40` — `<Pressable accessibilityRole="button" accessibilityLabel={field === "start" ? t("trends:filters.startCalendarLabel") : t("trends:filters.endCalendarLabel")} onPress={() => filters.openCalendar(field)} className="size-tou…`
- `mobile/features/trends/components/TrendsDateFilter.tsx:46` — `<Pressable accessibilityRole="button" accessibilityLabel={t("trends:filters.cancelLabel")} onPress={filters.cancelRange} className="min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md bg-surface-m…`
- `mobile/features/trends/components/TrendsDateFilter.tsx:47` — `<Pressable accessibilityRole="button" accessibilityLabel={t("trends:filters.applyLabel")} onPress={filters.applyRange} className="min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md bg-primary"><T…`
- `mobile/features/trends/components/TrendsInfo.tsx:15` — `return <View className="min-w-0">`
- `mobile/features/trends/components/TrendsInfo.tsx:16` — `<Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ expanded: info.open }} aria-expanded={info.open} accessibilityElementsHidden={info.open} importantForAccessibility={info…`
- `mobile/features/trends/components/TrendsInfo.tsx:17` — `{!iconOnly ? <Text accessibilityRole={heading ? "header" : undefined} variant={heading ? "section-title" : "small"} weight={heading ? "bold" : "semibold"} tone={heading ? "default" : "muted"} className="shrink">{label}</…`
- `mobile/features/trends/components/TrendsInfo.tsx:24` — `<View accessibilityViewIsModal className="w-full max-w-dialog-sm rounded-lg border border-border bg-surface p-lg">`
- `mobile/features/trends/components/TrendsInfo.tsx:25` — `<Pressable accessibilityRole="button" accessibilityLabel={t("trends:info.closeLabel", { label: accessibilityLabel })} onPress={info.close} className="mb-sm min-h-touch-compact flex-row items-center gap-sm self-start">`
- `mobile/features/trends/components/TrendsInfo.tsx:26` — `<Text variant="body-lg" weight="semibold" className="shrink">{label}</Text>`
- `mobile/features/trends/components/TrendsInfo.tsx:30` — `<Pressable accessibilityRole="button" accessibilityLabel={t("trends:info.doneLabel", { label: accessibilityLabel })} onPress={info.close} className="mt-sm min-h-touch-compact justify-center self-end">`
- `mobile/features/trends/components/TrendsSummary.tsx:29` — `<Text accessibilityRole="header" variant="title" weight="semibold" className="min-w-0 flex-1">{t("trends:contexts.title")}</Text>`
- `mobile/features/trends/components/TrendsSummary.tsx:33` — `<Pressable accessibilityRole="switch" accessibilityLabel={t("trends:contexts.compareLabel")} accessibilityState={{ checked: model.contextComparisonEnabled }} onPress={() => model.setContextComparisonEnabled(!model.contex…`
- `mobile/features/trends/components/TrendsSummary.tsx:48` — `<Text variant="small" tone="muted" className="min-w-0 flex-1">{model.contextComparisonSummary.explanation}</Text>`

</details>

<details>
<summary>Physical direction, row order, arrows, and chart/clock coordinates (185 locations)</summary>

- `mobile/app/_layout.tsx:10` — `import { ArrowLeftIcon } from "phosphor-react-native";`
- `mobile/app/_layout.tsx:44` — `<ArrowLeftIcon size={sizing["icon-md"]} color={colors.text} weight="regular" />`
- `mobile/components/AppTabBar.tsx:18` — `<Container maxWidth="dashboard" className="flex-row items-stretch px-xs">`
- `mobile/components/ClockPicker.tsx:19` — `<View className="mb-md flex-row items-stretch gap-sm">`
- `mobile/components/ClockPicker.tsx:20` — `<View className="min-w-0 flex-1 flex-row items-center gap-xs">`
- `mobile/components/ClockPicker.tsx:30` — `{clock.is12Hour ? <View className="mb-md flex-row justify-center gap-sm">`
- `mobile/components/ClockPicker.tsx:38` — `width={diameter} height={diameter} viewBox={ˋ0 0 ${dial.diameter} ${dial.diameter}ˋ} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>`
- `mobile/components/ClockPicker.tsx:46` — `const style = { width: size * scale, height: size * scale, left: (center - size / 2 + Math.sin(angle) * radius) * scale, top: (center - size / 2 - Math.cos(angle) * radius) * scale };`
- `mobile/components/ClockPicker.tsx:62` — `style={{ left: left * scale, top: top * scale, width: buttonSize * scale, height: buttonSize * scale }}>`
- `mobile/components/ClockPicker.tsx:63` — `<View className={selected ? "rounded-full" : ""} style={{ position: "absolute", left: (tickX - tickWidth / 2 - left) * scale, top: (tickY - tickHeight / 2 - top) * scale, width: tickWidth * scale, height: tickHeight * sc…`
- `mobile/components/PickerDialog.tsx:17` — `<View className="mb-lg flex-row items-center gap-sm">`
- `mobile/components/ReviewHeader.tsx:9` — `<View className="mb-lg -mx-screen-x flex-row justify-between border-b border-border px-screen-x md:-mx-xxl md:px-xxl lg:-mx-3xl lg:px-3xl">`
- `mobile/components/TimeFormatSetting.tsx:11` — `<View className="flex-row flex-wrap gap-sm">`
- `mobile/components/TimeInput.tsx:25` — `return <View className="min-w-context-tile flex-1 flex-row flex-wrap items-center gap-xs">`
- `mobile/components/ui/Layout.tsx:23` — `return <View {...props} className={ˋmin-w-0 flex-row ${wrap ? "flex-wrap" : ""} ${className ?? ""}ˋ}`
- `mobile/components/ui/Layout.tsx:46` — `<View className="w-full min-w-0 flex-row flex-wrap" style={{ gap: gapSize }} onLayout={(event) => {`
- `mobile/features/auth/components/AuthScreen.tsx:51` — `<View className="mt-lg flex-row flex-wrap items-center justify-center gap-xs">`
- `mobile/features/glucose/components/AddGlucoseScreen.tsx:29` — `<View className="flex-row flex-wrap items-start gap-md">`
- `mobile/features/glucose/components/CareScreen.tsx:36` — `<View className="mb-xl flex-row flex-wrap items-center gap-lg rounded-md border border-placeholder-border bg-placeholder-surface p-lg opacity-mock" style={[cardShadow, { borderWidth: StyleSheet.hairlineWidth }]}>`
- `mobile/features/glucose/components/CareSettingRows.tsx:4` — `import { CaretRightIcon } from "phosphor-react-native";`
- `mobile/features/glucose/components/CareSettingRows.tsx:42` — `<View className={ˋmin-h-setting-row-min flex-row flex-wrap items-center gap-md border-b border-border px-lg py-md ${getToneClassName(tone)}ˋ} style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>`
- `mobile/features/glucose/components/CareSettingRows.tsx:48` — `<View className="flex-row flex-wrap items-center justify-between gap-sm">`
- `mobile/features/glucose/components/CareSettingRows.tsx:87` — `className={ˋmin-h-setting-row-min flex-row flex-wrap items-center gap-md border-b border-border px-lg py-md ${getToneClassName(tone)}ˋ}`
- `mobile/features/glucose/components/CareSettingRows.tsx:98` — `<View className="flex-row flex-wrap items-center justify-between gap-sm">`
- `mobile/features/glucose/components/CareSettingRows.tsx:105` — `<CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} />`
- `mobile/features/glucose/components/GlucoseDateTimePickers.tsx:3` — `import { CaretLeftIcon, CaretRightIcon } from "phosphor-react-native";`
- `mobile/features/glucose/components/GlucoseDateTimePickers.tsx:19` — `<View className="mb-md flex-row items-center gap-sm">`
- `mobile/features/glucose/components/GlucoseDateTimePickers.tsx:20` — `<Pressable accessibilityRole="button" accessibilityLabel={t("common:calendar.previousMonthLabel")} onPress={previousMonth} className="size-touch-compact shrink-0 items-center justify-center"><CaretLeftIcon size={sizing["…`
- `mobile/features/glucose/components/GlucoseDateTimePickers.tsx:22` — `<Pressable accessibilityRole="button" accessibilityLabel={t("common:calendar.nextMonthLabel")} onPress={nextMonth} className="size-touch-compact shrink-0 items-center justify-center"><CaretRightIcon size={sizing["icon-md…`
- `mobile/features/glucose/components/GlucoseDateTimePickers.tsx:24` — `<View className="flex-row">`
- `mobile/features/glucose/components/GlucoseDateTimePickers.tsx:27` — `<View className="mt-sm flex-row flex-wrap">`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:42` — `<View className="flex-row flex-wrap gap-sm">`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:65` — `<View className="flex-row flex-wrap gap-md">`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:68` — `<View className="min-h-input flex-row items-center rounded-md border border-border bg-surface">`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:69` — `<TextInput accessibilityLabel={t("glucose:entry.dateInputLabel")} accessibilityHint={t("glucose:entry.dateHint")} placeholder={t("glucose:entry.datePlaceholder")} onChangeText={form.changeDate} onBlur={onDateBlur} classN…`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:72` — `<Text className="mt-xs pl-md text-caption text-text-muted">{t("glucose:entry.datePlaceholder")}</Text>`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:77` — `<View className="min-h-input flex-row items-center rounded-md border border-border bg-surface">`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:78` — `<TimeInput accessibilityLabel={t("glucose:entry.timeInputLabel")} onChangeText={form.changeTime} onBlur={onTimeBlur} className="min-h-input min-w-0 grow shrink pl-md text-small text-text" value={form.draft.timeInput} />`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:87` — `<View className="mb-md flex-row items-center gap-sm"><TagIcon size={sizing["icon-sm"]} color={colors.textMuted} /><Text className="text-caption font-bold uppercase tracking-widest text-text-muted">{t("glucose:entry.tagsH…`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:90` — `<View className="flex-row flex-wrap gap-sm">`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:93` — `<Pressable key={tag.toLowerCase()} accessibilityRole="button" accessibilityLabel={t("glucose:entry.tagLabel", { name: tag })} accessibilityState={{ selected }} onPress={() => form.toggleTag(tag)} className={ˋmin-h-touch-…`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:99` — `<Pressable accessibilityRole="button" accessibilityLabel={t("glucose:entry.moreTagsLabel")} accessibilityState={{ expanded: form.tagPickerOpen }} onPress={form.openTagPicker} className="min-h-touch-compact flex-row items…`
- `mobile/features/glucose/components/GlucoseFormFields.tsx:107` — `<Pressable accessibilityRole="button" accessibilityLabel={t("glucose:entry.notesToggleLabel")} accessibilityState={{ expanded: form.notesOpen }} onPress={form.toggleNotes} className="min-h-touch-compact flex-row items-ce…`
- `mobile/features/glucose/components/GlucoseHistoryRow.tsx:3` — `import { CaretRightIcon } from "phosphor-react-native";`
- `mobile/features/glucose/components/GlucoseHistoryRow.tsx:26` — `<Pressable accessibilityRole="button" accessibilityLabel={readOnly ? t("glucose:details.viewReadingLabel", { id: measurement.id }) : t("glucose:details.editReadingLabel", { id: measurement.id })} onPress={onPress} classN…`
- `mobile/features/glucose/components/GlucoseHistoryRow.tsx:28` — `<View className="min-w-0 flex-1 basis-2/3 flex-row items-stretch gap-xs">`
- `mobile/features/glucose/components/GlucoseHistoryRow.tsx:42` — `<CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} style={{ marginTop: spacing.xs }} />`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:3` — `import { CaretRightIcon } from "phosphor-react-native";`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:56` — `<View className="mb-lg flex-row flex-wrap items-center justify-between gap-sm">`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:63` — `<View className="flex-row flex-wrap items-center justify-between gap-sm">`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:65` — `<View className="mb-lg flex-row flex-wrap items-baseline gap-sm">`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:72` — `<View className="mb-sm flex-row items-center gap-sm">`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx:90` — `<CaretRightIcon size={sizing["icon-md"]} color={colors.danger} />`
- `mobile/features/glucose/components/GlucoseTagDialog.tsx:17` — `<View className="mb-lg flex-row items-center gap-sm">`
- `mobile/features/glucose/components/GlucoseTagDialog.tsx:43` — `{dialog.kind === "blocked" ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.acknowledgeLabel")} onPress={picker.cancelDialog} className="min-h-touch items-center justify-center rounded-md bg-pr…`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:24` — `<View className="mb-sm flex-row items-center gap-sm">`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:30` — `<View className="mb-md min-h-touch flex-row items-center gap-sm rounded-md border border-border bg-surface px-md">`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:38` — `<View key={id} className={ˋmb-sm min-h-5xl flex-row items-center rounded-md border px-sm ${checked ? "border-primary bg-surface-muted" : "border-border bg-surface"}ˋ}>`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:39` — `<Pressable accessibilityRole="checkbox" accessibilityLabel={t("glucose:tags.selectLabel", { name: label })} accessibilityState={{ checked }} onPress={() => picker.toggleTag(id)} className="min-h-5xl min-w-0 flex-1 flex-r…`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx:56` — `{picker.canCreate ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.createButtonLabel")} onPress={picker.beginCreate} className="mt-md min-h-touch flex-row items-center gap-sm rounded-md border …`
- `mobile/features/glucose/components/GlucoseTargetScreen.tsx:91` — `<View className="flex-row flex-wrap items-end gap-md">`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx:70` — `left: Math.max(0, Math.min(point.x - touchSize / 2, canvasWidth - touchSize)),`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx:92` — `<View className="mb-sm flex-row flex-wrap items-baseline justify-between gap-sm">`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx:97` — `style={{ pointerEvents: "none" }} className="absolute left-0 right-0 top-0 items-start opacity-0">`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx:138` — `style={{ color: point.color, left: valueBoxes[index].left, top: plotTop + valueBoxes[index].top, width: valueWidth }}>`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx:143` — `style={{ left: timeBoxes[index].left, top: timeTop + timeBoxes[index].top, width: timeWidth }}>`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx:148` — `style={{ color: colors.textMuted, width: targetWidth, left: plotWidth + spacing.sm, top: plotTop + yFor(index === 0 ? target.high : target.low) - labelHeight / 2 }}>`
- `mobile/features/glucose/components/GlucoseUnitDropdown.tsx:24` — `className="min-h-input flex-row items-center justify-between gap-xs rounded-md border border-border bg-surface px-md py-sm"`
- `mobile/features/glucose/components/GlucoseUnitDropdown.tsx:29` — `{open ? <View accessibilityRole="menu" className="absolute left-0 right-0 top-full z-30 mt-xs overflow-hidden rounded-md border border-border bg-surface" style={{ boxShadow: shadows.popover }}>`
- `mobile/features/glucose/components/GlucoseUnitDropdown.tsx:36` — `className={ˋmin-h-touch flex-row items-center justify-between gap-xs px-md py-sm ${selected ? "bg-surface-muted" : "bg-surface"}ˋ}`
- `mobile/features/glucose/components/GlucoseUnitSelector.tsx:15` — `<View className="flex-row flex-wrap gap-sm">`
- `mobile/features/glucose/components/HistoryScreen.tsx:44` — `<View className="mb-lg -mx-screen-x flex-row items-stretch justify-between border-b border-border px-screen-x md:-mx-xxl md:px-xxl lg:-mx-3xl lg:px-3xl">`
- `mobile/features/glucose/components/HistoryScreen.tsx:51` — `<View className="min-h-touch-compact max-w-full flex-row items-center gap-sm rounded-full border border-border bg-surface px-md py-sm opacity-placeholder">`
- `mobile/features/glucose/components/HistoryScreen.tsx:58` — `<View className="mb-xl flex-row flex-wrap gap-sm">`
- `mobile/features/glucose/components/details/GlucoseDetailsActions.tsx:22` — `<View className="flex-row flex-wrap gap-md">`
- `mobile/features/glucose/components/details/GlucoseDetailsActions.tsx:24` — `className="min-h-button min-w-0 flex-row items-center justify-center gap-sm rounded-md bg-surface-muted px-lg py-md">`
- `mobile/features/glucose/components/details/GlucoseDetailsActions.tsx:30` — `disabled={disabled} className="flex-row gap-sm" leadingIcon={<CheckIcon size={sizing["icon-sm"]} color={colors.surface} />} onPress={onSave} />`
- `mobile/features/glucose/components/details/GlucoseDetailsHeader.tsx:11` — `<View className="mb-xl flex-row items-center gap-md">`
- `mobile/features/glucose/components/details/GlucoseTrendSection.tsx:30` — `<View className="flex-row flex-wrap justify-center gap-xs">`
- `mobile/features/history/components/HistoryDateFilter.tsx:14` — `<Pressable accessibilityRole="button" accessibilityLabel={t("history:filters.dateLabel")} accessibilityState={{ expanded: filters.menuOpen }} onPress={filters.openMenu} className="min-h-touch-compact max-w-full flex-row …`
- `mobile/features/history/components/HistoryDateFilter.tsx:29` — `{filters.dateOptions.map(({ value: option, label }) => <Pressable key={option} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: filters.selectedDateOption === option }} onPress={() => f…`
- `mobile/features/history/components/HistoryDateFilter.tsx:37` — `<View className="flex-row items-center rounded-md border border-border bg-surface">`
- `mobile/features/history/components/HistoryDateFilter.tsx:44` — `<View className="flex-row flex-wrap gap-sm">`
- `mobile/features/history/components/HistoryScreen.tsx:27` — `<View className="mb-xl flex-row flex-wrap gap-sm">`
- `mobile/features/medications/components/AddMedicationScreen.tsx:63` — `<View className="mb-lg flex-row flex-wrap gap-sm">`
- `mobile/features/medications/components/AddMedicationScreen.tsx:78` — `<View className="flex-row flex-wrap gap-md">`
- `mobile/features/medications/components/AddMedicationScreen.tsx:89` — `<View className="flex-row flex-wrap gap-sm">`
- `mobile/features/medications/components/AddMedicationScreen.tsx:111` — `<View className="flex-row flex-wrap items-end gap-md">`
- `mobile/features/medications/components/AddMedicationScreen.tsx:137` — `<View className="flex-row flex-wrap gap-md">`
- `mobile/features/medications/components/EditMedicationScreen.tsx:70` — `<View className="flex-row flex-wrap items-end gap-md">`
- `mobile/features/medications/components/EditMedicationScreen.tsx:98` — `<View className="flex-row flex-wrap items-end gap-md">`
- `mobile/features/medications/components/EditMedicationScreen.tsx:124` — `<View className="flex-row flex-wrap gap-md">`
- `mobile/features/medications/components/LogMedicationScreen.tsx:87` — `<View className="mb-lg flex-row flex-wrap items-center gap-lg">`
- `mobile/features/medications/components/LogMedicationScreen.tsx:97` — `<View className="flex-row flex-wrap items-end gap-md">`
- `mobile/features/medications/components/MedicationChoiceControls.tsx:54` — `className="min-h-touch flex-row items-center gap-sm rounded-md border border-border bg-surface-muted px-md py-sm"`
- `mobile/features/medications/components/MedicationDetailsScreen.tsx:50` — `<View className="mb-md flex-row flex-wrap items-center gap-lg">`
- `mobile/features/medications/components/MedicationForm.tsx:29` — `<View className="mb-xl flex-row items-center gap-sm">`
- `mobile/features/medications/components/MedicationForm.tsx:60` — `<View className={ˋflex-row rounded-md border border-border bg-surface-muted ${time ? "px-sm" : "px-md"} ${multiline ? "items-start" : "items-center"}ˋ} style={{ borderWidth: StyleSheet.hairlineWidth }}>`
- `mobile/features/medications/components/MedicationForm.tsx:72` — `{trailing ? <View className="ml-sm shrink-0">{trailing}</View> : null}`
- `mobile/features/medications/components/MedicationForm.tsx:86` — `<View className="flex-row flex-wrap justify-between gap-lg border-t border-border py-md" style={{ borderTopWidth: StyleSheet.hairlineWidth }}>`
- `mobile/features/medications/components/MedicationForm.tsx:88` — `<Text variant="small" weight="extrabold" className="min-w-0 flex-1 basis-1/3 text-right">{value}</Text>`
- `mobile/features/medications/components/MedicationForm.tsx:102` — `<View className="mb-lg flex-row flex-wrap gap-xs rounded-md bg-surface-muted p-xs">`
- `mobile/features/medications/components/MedicationForm.tsx:137` — `className="mb-xl min-h-button flex-row items-center gap-md rounded-md border border-border bg-surface-muted px-lg py-md"`
- `mobile/features/medications/components/MedicationGlyphs.tsx:11` — `ArrowLeftIcon`
- `mobile/features/medications/components/MedicationGlyphs.tsx:64` — `<ArrowLeftIcon size={sizing["icon-md"]} color={color} weight="regular" />`
- `mobile/features/medications/components/MedicationRows.tsx:5` — `import { CaretRightIcon } from "phosphor-react-native";`
- `mobile/features/medications/components/MedicationRows.tsx:22` — `<View className="flex-row flex-wrap items-center gap-md rounded-md border border-border bg-surface px-md py-sm" style={{ borderWidth: StyleSheet.hairlineWidth }}>`
- `mobile/features/medications/components/MedicationRows.tsx:65` — `<View className={ˋflex-row flex-wrap items-center gap-md rounded-md border border-border px-md py-sm ${isTaken ? "bg-surface-muted" : "bg-surface"}ˋ} style={{ borderWidth: StyleSheet.hairlineWidth }}>`
- `mobile/features/medications/components/MedicationRows.tsx:114` — `className="mb-md min-h-button flex-row items-center gap-md rounded-md border border-border bg-surface px-lg py-sm"`
- `mobile/features/medications/components/MedicationRows.tsx:122` — `<CaretRightIcon size={sizing["icon-sm"]} color={colors.textMuted} />`
- `mobile/features/medications/components/MedicationRows.tsx:136` — `<View accessibilityLabel={t("medications:rows.pagesLabel", { count })} className="flex-row flex-wrap items-center justify-center pt-md">`
- `mobile/features/medications/components/MedicationScheduleControls.tsx:16` — `<View className="mb-md flex-row items-center gap-md">`
- `mobile/features/medications/components/MedicationScheduleControls.tsx:49` — `<View className="mb-md flex-row flex-wrap gap-xs">`
- `mobile/features/medications/components/MedicationScheduleControls.tsx:57` — `<View className="flex-row flex-wrap items-end gap-md">`
- `mobile/features/medications/components/MedicationScheduleScreen.tsx:94` — `<View className="mb-xl flex-row flex-wrap gap-sm">`
- `mobile/features/medications/components/MedicationScheduleScreen.tsx:146` — `<View className="flex-row flex-wrap gap-md">`
- `mobile/features/medications/components/MedicationSearchControls.tsx:23` — `<View className="min-h-input w-full flex-row items-center gap-sm rounded-full border border-border bg-surface-muted px-lg">`
- `mobile/features/medications/components/MedicationSearchControls.tsx:55` — `<View className="flex-row flex-wrap items-center gap-sm border-b border-border bg-surface px-md py-xs">`
- `mobile/features/medications/components/MedicationSearchControls.tsx:60` — `className="min-h-button min-w-0 flex-1 basis-1/2 flex-row items-center gap-md rounded-sm"`
- `mobile/features/medications/components/MedicationSearchControls.tsx:66` — `<View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-xs">`
- `mobile/features/medications/components/MedicationSummaryControls.tsx:27` — `<View className="mb-md flex-row items-start gap-sm">`
- `mobile/features/medications/components/MedicationSummaryScreen.tsx:64` — `<View className="mb-lg flex-row flex-wrap items-center gap-lg border-b border-border pb-lg" style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>`
- `mobile/features/medications/components/MedicationSummaryScreen.tsx:74` — `<View className="mb-xl flex-row flex-wrap gap-md">`
- `mobile/features/medications/components/MedicationSummaryScreen.tsx:84` — `<View className="mt-xl min-h-button flex-row flex-wrap items-center justify-between gap-sm py-sm rounded-md bg-surface-muted px-lg">`
- `mobile/features/medications/components/MedicationSummaryScreen.tsx:90` — `<View className="flex-row flex-wrap gap-md">`
- `mobile/features/medications/components/MedicationsScreen.tsx:85` — `className="mb-lg flex-row flex-wrap items-center gap-lg rounded-md border border-border bg-surface p-lg"`
- `mobile/features/medications/components/ReminderSettingsScreen.tsx:48` — `<View className="mb-md flex-row items-center gap-md">`
- `mobile/features/medications/components/ReminderSettingsScreen.tsx:55` — `<View className="flex-row flex-wrap gap-sm">`
- `mobile/features/medications/components/ReminderSettingsScreen.tsx:74` — `<View className="flex-row flex-wrap gap-md">`
- `mobile/features/medications/components/ReminderSettingsScreen.tsx:94` — `<View className="flex-row flex-wrap justify-between gap-sm border-b border-border py-md" style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>`
- `mobile/features/medications/components/SearchMedicationScreen.tsx:103` — `<View className="flex-row flex-wrap gap-md">`
- `mobile/features/today/components/DashboardMetricTile.tsx:34` — `<View className="min-h-xxl flex-row flex-wrap items-baseline gap-xs">`
- `mobile/features/today/components/TodayHeader.tsx:3` — `import { BellIcon, CaretDownIcon, CaretRightIcon, CaretUpIcon, ListIcon } from "phosphor-react-native";`
- `mobile/features/today/components/TodayHeader.tsx:31` — `<View className="z-10 mb-lg flex-row items-center justify-between pt-xs">`
- `mobile/features/today/components/TodayHeader.tsx:32` — `<View className="min-w-0 flex-1 pr-md">`
- `mobile/features/today/components/TodayHeader.tsx:39` — `className="min-h-touch-compact max-w-full flex-row items-center gap-sm rounded-full border border-border bg-surface px-md py-sm"`
- `mobile/features/today/components/TodayHeader.tsx:48` — `<View accessibilityRole="menu" className="absolute left-0 top-full z-30 mt-sm w-full overflow-hidden rounded-md border border-border bg-surface" style={cardShadow}>`
- `mobile/features/today/components/TodayHeader.tsx:55` — `className={ˋmin-h-touch-compact flex-row items-center justify-between gap-sm border-b border-border px-lg py-sm ${item !== "Medication" ? "opacity-placeholder" : ""}ˋ}`
- `mobile/features/today/components/TodayHeader.tsx:59` — `{item === "Medication" ? <CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} /> : null}`
- `mobile/features/today/components/TodayHeader.tsx:75` — `<View className="absolute right-sm top-sm size-md rounded-full border-2 border-background bg-danger" />`
- `mobile/features/today/components/TodayInsightCard.tsx:3` — `import { CaretRightIcon, SparkleIcon } from "phosphor-react-native";`
- `mobile/features/today/components/TodayInsightCard.tsx:16` — `className="flex-row flex-wrap items-center gap-md rounded-md border border-placeholder-border bg-placeholder-surface p-lg opacity-mock"`
- `mobile/features/today/components/TodayInsightCard.tsx:27` — `className="min-h-touch-compact max-w-full flex-row items-center gap-sm self-start rounded-full border border-border px-md py-sm"`
- `mobile/features/today/components/TodayInsightCard.tsx:30` — `<CaretRightIcon size={sizing["icon-sm"]} color={colors.primary} />`
- `mobile/features/today/components/TodayLogSection.tsx:4` — `import { CaretRightIcon } from "phosphor-react-native";`
- `mobile/features/today/components/TodayLogSection.tsx:22` — `<View className="mt-md mb-md flex-row flex-wrap items-baseline justify-between gap-sm">`
- `mobile/features/today/components/TodayLogSection.tsx:61` — `className="min-h-touch flex-row flex-wrap items-center gap-md border-b border-border px-lg py-md"`
- `mobile/features/today/components/TodayLogSection.tsx:74` — `<CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} />`
- `mobile/features/today/components/TodayLogSection.tsx:88` — `className="min-h-touch flex-row flex-wrap items-center gap-md border-b border-mock-border bg-mock-surface px-lg py-md opacity-mock"`
- `mobile/features/today/components/TodayLogSection.tsx:97` — `<CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} />`
- `mobile/features/today/components/TodayNextUpCard.tsx:3` — `import { CaretRightIcon } from "phosphor-react-native";`
- `mobile/features/today/components/TodayNextUpCard.tsx:20` — `className="mb-md flex-row flex-wrap items-center gap-md rounded-md border border-mock-border bg-mock-surface p-md opacity-mock"`
- `mobile/features/today/components/TodayNextUpCard.tsx:30` — `<View className="max-w-full flex-row items-center gap-xs">`
- `mobile/features/today/components/TodayNextUpCard.tsx:32` — `<CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} />`
- `mobile/features/trends/components/AverageGlucoseHeader.tsx:12` — `<View accessibilityLabel={t("trends:average.valueLabel", { value: model.formatValue(summary.average) })} className="mt-md flex-row flex-wrap items-baseline gap-sm">`
- `mobile/features/trends/components/GlucoseScatterPlot.tsx:4` — `import { CaretLeftIcon, CaretRightIcon } from "phosphor-react-native";`
- `mobile/features/trends/components/GlucoseScatterPlot.tsx:50` — `style={{ position: "absolute", width: sizing["touch-compact"], height: sizing["touch-compact"], borderRadius: radii.pill, left: point.x - sizing["touch-compact"] / 2, top: point.y - sizing["touch-compact"] / 2, zIndex: 1…`
- `mobile/features/trends/components/GlucoseScatterPlot.tsx:62` — `<View className="mt-md flex-row items-center justify-between gap-sm">`
- `mobile/features/trends/components/GlucoseScatterPlot.tsx:63` — `<Pressable accessibilityRole="button" accessibilityLabel={t("trends:chart.previousPointLabel")} onPress={model.previousPoint} className="min-h-touch-compact min-w-touch-compact items-center justify-center rounded-md bg-s…`
- `mobile/features/trends/components/GlucoseScatterPlot.tsx:65` — `<Pressable accessibilityRole="button" accessibilityLabel={t("trends:chart.nextPointLabel")} onPress={model.nextPoint} className="min-h-touch-compact min-w-touch-compact items-center justify-center rounded-md bg-surface-m…`
- `mobile/features/trends/components/GlucoseScatterPlot.tsx:71` — `function ViewlessGrid({ x, right, y, label }: { x: number; right: number; y: number; label: string }) {`
- `mobile/features/trends/components/TrendsContextComparison.tsx:3` — `import { ArrowDownRightIcon, ArrowUpRightIcon } from "phosphor-react-native";`
- `mobile/features/trends/components/TrendsContextComparison.tsx:10` — `const DirectionIcon = row.difference !== null && row.difference < 0 ? ArrowDownRightIcon : ArrowUpRightIcon;`
- `mobile/features/trends/components/TrendsContextComparison.tsx:12` — `<View className="flex-row items-start justify-between gap-md">`
- `mobile/features/trends/components/TrendsContextComparison.tsx:16` — `{row.previous.count > 0 ? <View className="mt-xs flex-row flex-wrap gap-xs">`
- `mobile/features/trends/components/TrendsContextComparison.tsx:23` — `<View accessibilityLabel={t("trends:contexts.currentValueLabel", { label: row.label, value: model.formatValue(row.current.average) })} className="flex-row flex-wrap items-baseline justify-end gap-xs">`
- `mobile/features/trends/components/TrendsContextComparison.tsx:27` — `{row.level >= 2 && !row.concentrated ? <View className="flex-row items-center justify-end gap-xs">`
- `mobile/features/trends/components/TrendsContextComparison.tsx:29` — `<Text testID={ˋcontext-change-${row.key}ˋ} variant="small" weight={row.level === 3 ? "semibold" : "regular"} tone="muted" className="shrink text-right">{model.formatDifference(row.difference, false)}</Text>`
- `mobile/features/trends/components/TrendsDateFilter.tsx:13` — `<View className="mb-lg flex-row flex-wrap items-center justify-between gap-sm">`
- `mobile/features/trends/components/TrendsDateFilter.tsx:14` — `<Pressable accessibilityRole="button" accessibilityLabel={t("trends:filters.dateLabel")} accessibilityState={{ expanded: filters.menuOpen }} onPress={filters.openMenu} className="min-h-input shrink flex-row items-center …`
- `mobile/features/trends/components/TrendsDateFilter.tsx:30` — `{filters.dateOptions.map(({ value: option, label }) => <Pressable key={option} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: filters.range.kind === option }} onPress={() => filters.s…`
- `mobile/features/trends/components/TrendsDateFilter.tsx:38` — `<View className="flex-row items-center rounded-md border border-border bg-surface">`
- `mobile/features/trends/components/TrendsDateFilter.tsx:45` — `<View className="flex-row flex-wrap gap-sm">`
- `mobile/features/trends/components/TrendsInfo.tsx:16` — `<Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ expanded: info.open }} aria-expanded={info.open} accessibilityElementsHidden={info.open} importantForAccessibility={info…`
- `mobile/features/trends/components/TrendsInfo.tsx:25` — `<Pressable accessibilityRole="button" accessibilityLabel={t("trends:info.closeLabel", { label: accessibilityLabel })} onPress={info.close} className="mb-sm min-h-touch-compact flex-row items-center gap-sm self-start">`
- `mobile/features/trends/components/TrendsSummary.tsx:13` — `return <View className="mb-lg flex-row flex-wrap gap-md">`
- `mobile/features/trends/components/TrendsSummary.tsx:28` — `<View className="mb-sm flex-row items-center justify-between gap-md">`
- `mobile/features/trends/components/TrendsSummary.tsx:33` — `<Pressable accessibilityRole="switch" accessibilityLabel={t("trends:contexts.compareLabel")} accessibilityState={{ checked: model.contextComparisonEnabled }} onPress={() => model.setContextComparisonEnabled(!model.contex…`
- `mobile/features/trends/components/TrendsSummary.tsx:40` — `{model.summary.contexts.length ? model.summary.contexts.map((row) => <View key={row.label} testID="trends-context-row" className="flex-row flex-wrap items-baseline justify-between gap-sm border-b border-border py-md">`
- `mobile/features/trends/components/TrendsSummary.tsx:46` — `{model.contextComparisonEnabled && model.contextComparisonSummary ? <View testID="context-comparison-summary" className="mt-md flex-row items-start gap-md">`
- `mobile/features/trends/services/trends.ts:126` — `left: Math.max(spacing.sm, Math.min(point.x - tooltipWidth / 2, width - tooltipWidth - spacing.sm)),`
- `mobile/hooks/useClockPicker.ts:71` — `{ left: 0, top: 0, width: diameter, height: diameter }, active.mode);`
- `mobile/utils/chartLabels.ts:2` — `export interface ChartLabelBox { id: string; left: number; top: number; width: number; height: number }`
- `mobile/utils/chartLabels.ts:12` — `const box = { id: anchor.id, left: Math.max(0, Math.min(anchor.x - width / 2, plotWidth - width)), top: Math.floor(anchor.y), width, height: Math.ceil(height) };`
- `mobile/utils/datePicker.ts:60` — `layout: { left: number; top: number; width: number; height: number }, mode: "hour" | "minute") {`

</details>

Text in inherited shared controls also depends on the fixed-size wrappers at their call sites. The inventory above includes constrained shared controls even when the actual text is supplied by props. Horizontal `flex-row` layouts throughout the app also assume a row order; assess them alongside logical spacing and icon mirroring for RTL.

### Assets and developer diagnostics

- The 21 app-owned SVG icon assets contain no `<text>`, `<tspan>`, or embedded image elements. No app-owned raster text asset was found. No sentence emoji was found. Standalone punctuation/icons stayed in code; the tag rename arrow stays inside its whole translated preview message and needs RTL review.
- Environment-configuration errors, provider misuse errors, mock cursor diagnostics, route names, API enums, testIDs, analytics/log strings, brand names, and drug names remain untranslated. The auth configuration diagnostics at `mobile/features/auth/hooks/AuthProvider.tsx:50` are developer-facing setup messages.

## Commits and changed files

Each namespace batch was committed after its TypeScript/lint checks. The final verification/report commit adds the regression checks and this report. The branch was subsequently rebased onto main at `93725774`; all namespace commits and the auth Slot fix were retained.

Changed files (including shared infrastructure and tests):

- `docs/i18n-phase1-report.md`
- `mobile/app/(tabs)/_layout.tsx`
- `mobile/app/_layout.tsx`
- `mobile/components/ClockPicker.tsx`
- `mobile/components/PickerDialog.tsx`
- `mobile/components/ReviewHeader.tsx`
- `mobile/components/TimeFormatSetting.tsx`
- `mobile/components/TimeInput.tsx`
- `mobile/features/auth/api/authApi.ts`
- `mobile/features/auth/components/AuthLoadingScreen.tsx`
- `mobile/features/auth/components/AuthScreen.tsx`
- `mobile/features/auth/hooks/AuthProvider.test.tsx`
- `mobile/features/auth/hooks/AuthProvider.tsx`
- `mobile/features/auth/hooks/useAuthForm.ts`
- `mobile/features/auth/services/authSession.ts`
- `mobile/features/coach/components/CoachScreen.tsx`
- `mobile/features/glucose/api/glucoseEntriesApi.ts`
- `mobile/features/glucose/api/mockGlucoseEntriesApi.ts`
- `mobile/features/glucose/components/AddGlucoseScreen.tsx`
- `mobile/features/glucose/components/CareScreen.tsx`
- `mobile/features/glucose/components/CareSettingRows.tsx`
- `mobile/features/glucose/components/GlucoseDateTimePickers.tsx`
- `mobile/features/glucose/components/GlucoseFormFields.tsx`
- `mobile/features/glucose/components/GlucoseHistoryRow.tsx`
- `mobile/features/glucose/components/GlucoseSummaryCard.tsx`
- `mobile/features/glucose/components/GlucoseSummaryResponsive.test.tsx`
- `mobile/features/glucose/components/GlucoseTagDialog.tsx`
- `mobile/features/glucose/components/GlucoseTagPicker.tsx`
- `mobile/features/glucose/components/GlucoseTargetScreen.tsx`
- `mobile/features/glucose/components/GlucoseTrendChart.tsx`
- `mobile/features/glucose/components/GlucoseUnitDropdown.tsx`
- `mobile/features/glucose/components/GlucoseUnitSelector.tsx`
- `mobile/features/glucose/components/HistoryScreen.tsx`
- `mobile/features/glucose/components/RemoteGlucoseDetails.tsx`
- `mobile/features/glucose/components/details/EditableGlucoseDetails.tsx`
- `mobile/features/glucose/components/details/GlucoseDetailsActions.tsx`
- `mobile/features/glucose/components/details/GlucoseDetailsFooter.tsx`
- `mobile/features/glucose/components/details/GlucoseDetailsHeader.tsx`
- `mobile/features/glucose/components/details/GlucoseReadingSection.tsx`
- `mobile/features/glucose/components/details/GlucoseTrendSection.tsx`
- `mobile/features/glucose/hooks/GlucoseProvider.tsx`
- `mobile/features/glucose/hooks/useAddGlucoseForm.ts`
- `mobile/features/glucose/hooks/useEditGlucoseForm.ts`
- `mobile/features/glucose/hooks/useGlucoseFormFields.ts`
- `mobile/features/glucose/hooks/useGlucoseHistory.ts`
- `mobile/features/glucose/hooks/useGlucoseReadingFocus.ts`
- `mobile/features/glucose/hooks/useGlucoseTagPicker.ts`
- `mobile/features/glucose/hooks/useGlucoseView.ts`
- `mobile/features/glucose/schema/glucoseForm.ts`
- `mobile/features/glucose/schema/glucoseMeasurement.ts`
- `mobile/features/glucose/schema/glucoseTag.ts`
- `mobile/features/glucose/schemas/glucoseApi.ts`
- `mobile/features/glucose/services/glucose.ts`
- `mobile/features/glucose/services/glucoseForm.ts`
- `mobile/features/glucose/services/glucoseHistory.ts`
- `mobile/features/glucose/services/glucoseSettings.ts`
- `mobile/features/glucose/services/glucoseSubmission.ts`
- `mobile/features/glucose/services/glucoseTags.ts`
- `mobile/features/glucose/services/glucoseTrend.ts`
- `mobile/features/history/components/HistoryDateFilter.tsx`
- `mobile/features/history/components/HistoryScreen.tsx`
- `mobile/features/history/hooks/useHistoryFilters.ts`
- `mobile/features/history/schema/historyDateRange.ts`
- `mobile/features/history/services/history.ts`
- `mobile/features/medications/components/AddMedicationScreen.tsx`
- `mobile/features/medications/components/EditMedicationScreen.tsx`
- `mobile/features/medications/components/LogMedicationScreen.tsx`
- `mobile/features/medications/components/MedicationDetailsScreen.tsx`
- `mobile/features/medications/components/MedicationForm.tsx`
- `mobile/features/medications/components/MedicationRows.tsx`
- `mobile/features/medications/components/MedicationScheduleControls.tsx`
- `mobile/features/medications/components/MedicationScheduleScreen.tsx`
- `mobile/features/medications/components/MedicationSearchControls.tsx`
- `mobile/features/medications/components/MedicationSummaryScreen.tsx`
- `mobile/features/medications/components/MedicationsScreen.tsx`
- `mobile/features/medications/components/ReminderSettingsScreen.tsx`
- `mobile/features/medications/components/SearchMedicationScreen.tsx`
- `mobile/features/medications/constants.ts`
- `mobile/features/today/components/TodayHeader.tsx`
- `mobile/features/today/components/TodayInsightCard.tsx`
- `mobile/features/today/components/TodayLogSection.tsx`
- `mobile/features/today/components/TodayNextUpCard.tsx`
- `mobile/features/today/components/TodayScreen.tsx`
- `mobile/features/today/services/todayGreeting.ts`
- `mobile/features/trends/components/AverageGlucoseHeader.tsx`
- `mobile/features/trends/components/GlucoseScatterPlot.tsx`
- `mobile/features/trends/components/TrendsContextComparison.tsx`
- `mobile/features/trends/components/TrendsDateFilter.tsx`
- `mobile/features/trends/components/TrendsInfo.tsx`
- `mobile/features/trends/components/TrendsScreen.tsx`
- `mobile/features/trends/components/TrendsSummary.tsx`
- `mobile/features/trends/hooks/useTrends.ts`
- `mobile/features/trends/schema/trendsDateRange.ts`
- `mobile/features/trends/services/trends.ts`
- `mobile/features/trends/services/trendsComparison.test.ts`
- `mobile/features/trends/services/trendsComparison.ts`
- `mobile/features/trends/services/trendsComparisonPresentation.ts`
- `mobile/hooks/useClockPicker.ts`
- `mobile/jest.setup.cjs`
- `mobile/package-lock.json`
- `mobile/package.json`
- `mobile/providers/TimePreferencesProvider.tsx`
- `mobile/scripts/check-i18n.cjs`
- `mobile/src/i18n/format.ts`
- `mobile/src/i18n/i18n.test.ts`
- `mobile/src/i18n/i18next.d.ts`
- `mobile/src/i18n/index.ts`
- `mobile/src/i18n/locales/en/auth.json`
- `mobile/src/i18n/locales/en/coach.json`
- `mobile/src/i18n/locales/en/common.json`
- `mobile/src/i18n/locales/en/glucose.json`
- `mobile/src/i18n/locales/en/history.json`
- `mobile/src/i18n/locales/en/medications.json`
- `mobile/src/i18n/locales/en/navigation.json`
- `mobile/src/i18n/locales/en/settings.json`
- `mobile/src/i18n/locales/en/today.json`
- `mobile/src/i18n/locales/en/trends.json`
- `mobile/type-tests/i18n.ts`
- `mobile/utils/date.ts`

## Rebase reconciliation

Main’s glucose editor focus, keyboard, cursor, and underline behavior was preserved. The component delegates its editing state, native focus ref, transition listener, and cleanup to `mobile/features/glucose/hooks/useGlucoseReadingFocus.ts:6`. It keeps rendering and translated labels in the component and introduces no component-to-service/API or hook-to-API imports. The full linter and a resolved-import layer audit pass without weakening architectural restrictions.

The new main-branch accessibility hint is extracted as `glucose:entry.valueEditHint` at `mobile/features/glucose/components/details/GlucoseReadingSection.tsx:32`. The existing native focus/underline tests and responsive editor tests pass. Fixture files and the architecture lint configuration remain unchanged relative to main.

## Commands

From `mobile/`, with a Node version supported by the existing project:

```sh
npm run typecheck
npm run lint
npm run check:i18n
EXPO_PUBLIC_USE_MOCKS=false npm run test:jest
npm run test:design-system
npm run typecheck:design-system
EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1 npx expo export --platform all --output-dir /tmp/veriwell-i18n-rebased-export
```

Native validation additionally requires Java and the configured Android device/emulator. No deployment or publishing was performed.
