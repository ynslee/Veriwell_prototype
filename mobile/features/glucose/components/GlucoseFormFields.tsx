import type { Ref } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  MoonIcon, MoonStarsIcon, ForkKnifeIcon, CheckCircleIcon, PersonSimpleRunIcon,
  DotsThreeIcon, CalendarBlankIcon, ClockIcon, TagIcon, NotePencilIcon,
  CaretDownIcon, CaretUpIcon, CaretCircleRightIcon, CheckIcon
} from "phosphor-react-native";

import { colors, sizing } from "../../../constants/tokens";
import type { GlucoseContext } from "../types";
import type { GlucoseFormFields as GlucoseFormFieldsState } from "../hooks/useGlucoseFormFields";
import { GlucoseTagPicker } from "./GlucoseTagPicker";
import { GlucoseCalendarPicker, GlucoseClockPicker } from "./GlucoseDateTimePickers";

const contextIcons: Partial<Record<GlucoseContext, typeof MoonIcon>> = {
  fasting: MoonIcon,
  before_meal: ForkKnifeIcon,
  after_meal: CheckCircleIcon,
  bedtime: MoonStarsIcon,
  exercise: PersonSimpleRunIcon,
  other: DotsThreeIcon
};

export function GlucoseFormFields({ form, requiredContext = false, fieldErrors = {}, onDateBlur, onTimeBlur, registerField }: {
  form: GlucoseFormFieldsState;
  requiredContext?: boolean;
  /** @deprecated Both form modes now wrap from their contents when needed. */
  wrapWhen?: boolean;
  fieldErrors?: Partial<Record<"context" | "dateInput" | "timeInput", string>>;
  registerField?: (field: "context" | "dateInput" | "timeInput") => Ref<View>;
  onDateBlur?: () => void;
  onTimeBlur?: () => void;
}) {
  return (
    <>
        <View ref={registerField?.("context")} collapsable={false} className="mb-lg rounded-dialog border border-border bg-surface p-lg">
          <Text className="mb-md text-caption font-bold uppercase tracking-widest text-text-muted">{requiredContext ? "Context (required)" : "Context"}</Text>
          <View className="flex-row flex-wrap gap-sm">
            {form.contextOptions.map(({ value: option, label, selected }) => {
              const Icon = contextIcons[option] ?? DotsThreeIcon;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected }}
                  onPress={() => form.changeContext(option)}
                  // Preserve context footprint pending approval of a context-tile minimum token.
                  className={`min-h-[80px] min-w-[76px] flex-1 basis-1/4 items-center justify-center gap-xs rounded-xl border-2 px-sm py-md ${selected ? "border-primary bg-surface-muted" : "border-surface-muted bg-surface-muted"}`}
                >
                  <Icon size={sizing["icon-md"]} color={selected ? colors.primary : colors.textMuted} />
                  <Text className={`text-center text-caption font-bold ${selected ? "text-primary" : "text-text-muted"}`}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          {fieldErrors.context ? <Text accessibilityLiveRegion="polite" className="mt-xs text-caption font-bold text-danger">{fieldErrors.context}</Text> : null}
        </View>

        <View className="mb-lg rounded-dialog border border-border bg-surface p-lg">
          <Text className="mb-md text-caption font-bold uppercase tracking-widest text-text-muted">When</Text>
          <View className="flex-row flex-wrap gap-md">
            <View ref={registerField?.("dateInput")} collapsable={false} className="min-w-0 max-w-full grow shrink-0">
              <Text className="mb-sm text-small text-text-muted">Date</Text>
              <View className="min-h-input flex-row items-center rounded-md border border-border bg-surface">
                <TextInput accessibilityLabel="Measurement date" accessibilityHint="Date format: DD-MM-YYYY" placeholder="DD-MM-YYYY" onChangeText={form.changeDate} onBlur={onDateBlur} className="min-h-input min-w-0 grow shrink pl-md text-small text-text" value={form.draft.dateInput} />
                <Pressable accessibilityRole="button" accessibilityLabel="Open measurement calendar" onPress={form.openCalendar} className="size-touch-compact shrink-0 items-center justify-center"><CalendarBlankIcon size={sizing["icon-sm"]} color={colors.primary} /></Pressable>
              </View>
              <Text className="mt-xs pl-md text-caption text-text-muted">DD-MM-YYYY</Text>
              {fieldErrors.dateInput ? <Text accessibilityLiveRegion="polite" className="mt-xs text-caption font-bold text-danger">{fieldErrors.dateInput}</Text> : null}
            </View>
            <View ref={registerField?.("timeInput")} collapsable={false} className="min-w-0 max-w-full grow shrink-0">
              <Text className="mb-sm text-small text-text-muted">Time</Text>
              <View className="min-h-input flex-row items-center rounded-md border border-border bg-surface">
                <TextInput accessibilityLabel="Measurement time" placeholder="HH:MM" onChangeText={form.changeTime} onBlur={onTimeBlur} className="min-h-input min-w-0 grow shrink pl-md text-small text-text" value={form.draft.timeInput} />
                <Pressable accessibilityRole="button" accessibilityLabel="Open measurement clock" onPress={form.openClock} className="size-touch-compact shrink-0 items-center justify-center"><ClockIcon size={sizing["icon-sm"]} color={colors.primary} /></Pressable>
              </View>
              {fieldErrors.timeInput ? <Text accessibilityLiveRegion="polite" className="mt-xs text-caption font-bold text-danger">{fieldErrors.timeInput}</Text> : null}
            </View>
          </View>
        </View>

        <View className="mb-lg rounded-dialog border border-border bg-surface p-lg">
          <View className="mb-md flex-row items-center gap-sm"><TagIcon size={sizing["icon-sm"]} color={colors.textMuted} /><Text className="text-caption font-bold uppercase tracking-widest text-text-muted">Tags (optional)</Text></View>
          {form.tagsLoading ? <Text accessibilityLiveRegion="polite" className="mb-sm text-caption text-text-muted">Loading tags…</Text> : null}
          {form.tagsError ? <View className="mb-sm"><Text accessibilityLiveRegion="polite" className="text-caption text-danger">Could not load tags. {form.tagsError}</Text><Pressable accessibilityRole="button" accessibilityLabel="Retry loading tags" onPress={() => { void form.refreshTags(); }} className="min-h-touch-compact justify-center"><Text className="text-caption font-bold text-primary">Retry</Text></Pressable></View> : null}
          <View className="flex-row flex-wrap gap-sm">
            {form.tagOptions.map(({ label: tag, selected }) => {
              return (
                <Pressable key={tag.toLowerCase()} accessibilityRole="button" accessibilityLabel={`Tag ${tag}`} accessibilityState={{ selected }} onPress={() => form.toggleTag(tag)} className={`min-h-touch-compact flex-row items-center gap-xs rounded-pill border px-md py-sm ${selected ? "border-primary bg-surface-muted" : "border-surface-muted bg-surface-muted"}`}>
                  {selected ? <CheckIcon size={sizing["icon-xs"]} color={colors.primary} /> : null}
                  <Text className={`text-caption ${selected ? "font-bold text-primary" : "text-text-muted"}`}>{tag}</Text>
                </Pressable>
              );
            })}
            <Pressable accessibilityRole="button" accessibilityLabel="See more tags" accessibilityState={{ expanded: form.tagPickerOpen }} onPress={form.openTagPicker} className="min-h-touch-compact flex-row items-center gap-xs rounded-pill border border-dashed border-border px-md py-sm">
              <Text className="text-caption text-text-muted">See more</Text><CaretCircleRightIcon size={sizing["icon-sm"]} color={colors.textMuted} weight="bold" />
            </Pressable>
          </View>

        </View>

        <View className="mb-lg rounded-dialog border border-border bg-surface p-lg">
          <Pressable accessibilityRole="button" accessibilityLabel="Toggle glucose notes" accessibilityState={{ expanded: form.notesOpen }} onPress={form.toggleNotes} className="min-h-touch-compact flex-row items-center gap-sm">
            <NotePencilIcon size={sizing["icon-sm"]} color={colors.textMuted} />
            <Text className="flex-1 text-caption font-bold uppercase tracking-widest text-text-muted">Notes{form.hasNote ? " · Added" : " (optional)"}</Text>
            {form.notesOpen ? <CaretUpIcon size={sizing["icon-sm"]} color={colors.textMuted} /> : <CaretDownIcon size={sizing["icon-sm"]} color={colors.textMuted} />}
          </Pressable>
          {/* Preserve the existing writing area pending approval of a notes-min sizing token. */}
          {form.notesOpen ? <TextInput accessibilityLabel="Glucose notes" multiline onChangeText={form.changeNote} placeholder="Write additional notes" className="mt-md min-h-[96px] rounded-md border border-border bg-surface p-lg text-small text-text" value={form.draft.noteInput} /> : null}
        </View>

    </>
  );
}

export function GlucoseFormPickers({ form }: { form: GlucoseFormFieldsState }) {
  return (
    <>
      {form.tagPickerOpen ? <GlucoseTagPicker availableTags={form.tagCatalog} selectedTags={form.draft.tags} onCreate={form.createTag} onRename={form.renameTag} onDelete={form.deleteTag} onApply={form.applyTags} onClose={form.closeTagPicker} allowManagement={form.canManageTags} /> : null}
      {form.picker === "date" ? <GlucoseCalendarPicker value={form.draft.dateInput} onSelect={form.changeDate} onClose={form.closePicker} /> : null}
      {form.picker === "time" ? <GlucoseClockPicker value={form.draft.timeInput} onSelect={form.changeTime} onClose={form.closePicker} /> : null}
    </>
  );
}
