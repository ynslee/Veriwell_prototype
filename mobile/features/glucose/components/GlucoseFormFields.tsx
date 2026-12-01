import { useTranslation } from "react-i18next";
import type { ViewInstance } from "react-native";
import { DateTimeFields } from "../../../components/DateTimeFields";
import type { Ref } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  MoonIcon, MoonStarsIcon, ForkKnifeIcon, CheckCircleIcon, PersonSimpleRunIcon,
  DotsThreeIcon, TagIcon, NotePencilIcon,
  CaretDownIcon, CaretUpIcon, CaretCircleRightIcon, CheckIcon
} from "phosphor-react-native";

import { colors, sizing } from "../../../constants/tokens";
import type { GlucoseContext } from "../types";
import type { GlucoseFormFields as GlucoseFormFieldsState } from "../hooks/useGlucoseFormFields";
import { GlucoseTagPicker } from "./GlucoseTagPicker";

const contextIcons: Partial<Record<GlucoseContext, typeof MoonIcon>> = {
  fasting: MoonIcon,
  before_meal: ForkKnifeIcon,
  after_meal: CheckCircleIcon,
  bedtime: MoonStarsIcon,
  exercise: PersonSimpleRunIcon,
  other: DotsThreeIcon
};

export function GlucoseFormFields({ form, requiredContext = false, fieldErrors = {}, onDateBlur, onTimeBlur, registerField, readOnly = false }: {
  form: GlucoseFormFieldsState;
  readOnly?: boolean;
  requiredContext?: boolean;
  /** @deprecated Both form modes now wrap from their contents when needed. */
  wrapWhen?: boolean;
  fieldErrors?: Partial<Record<"context" | "dateInput" | "timeInput", string>>;
  registerField?: (field: "context" | "dateInput" | "timeInput") => Ref<ViewInstance>;
  onDateBlur?: () => void;
  onTimeBlur?: () => void;
}) {
  const { t } = useTranslation(["glucose","common"]);
  return (
    <>
        <View ref={registerField?.("context")} collapsable={false} className="mb-lg rounded-dialog border border-border bg-surface p-lg">
          <Text className="mb-md text-caption font-bold uppercase tracking-widest text-text-muted">{requiredContext ? t("glucose:entry.requiredContextLabel") : t("glucose:entry.contextLabel")}</Text>
          <View className="flex-row flex-wrap gap-sm">
            {form.contextOptions.map(({ value: option, label, selected }) => {
              const Icon = contextIcons[option] ?? DotsThreeIcon;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected }}
                  disabled={readOnly}
                  onPress={readOnly ? undefined : () => form.changeContext(option)}
                  className={`min-h-context-tile min-w-context-tile flex-1 basis-1/4 items-center justify-center gap-xs rounded-xl border-2 px-sm py-md ${selected ? "border-primary bg-surface-muted" : "border-surface-muted bg-surface-muted"}`}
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
          <Text className="mb-md text-caption font-bold uppercase tracking-widest text-text-muted">{t("glucose:entry.whenHeading")}</Text>
          <DateTimeFields
            readOnly={readOnly}
            dateRef={registerField?.("dateInput")}
            timeRef={registerField?.("timeInput")}
            date={{
              label: t("glucose:entry.dateLabel"),
              inputLabel: t("glucose:entry.dateInputLabel"),
              pickerLabel: t("glucose:entry.calendarLabel"),
              placeholder: t("glucose:entry.datePlaceholder"),
              hint: t("glucose:entry.dateHint"),
              minimum: form.minimumDate,
              value: form.draft.dateInput,
              onChange: form.changeDate,
              onBlur: onDateBlur,
              error: fieldErrors.dateInput
            }}
            time={{
              label: t("glucose:entry.timeLabel"),
              inputLabel: t("glucose:entry.timeInputLabel"),
              pickerLabel: t("glucose:entry.clockLabel"),
              value: form.draft.timeInput,
              onChange: form.changeTime,
              onBlur: onTimeBlur,
              error: fieldErrors.timeInput
            }}
          />
        </View>

        <View className="mb-lg rounded-dialog border border-border bg-surface p-lg">
          <View className="mb-md flex-row items-center gap-sm"><TagIcon size={sizing["icon-sm"]} color={colors.textMuted} /><Text className="text-caption font-bold uppercase tracking-widest text-text-muted">{t("glucose:entry.tagsHeading")}</Text></View>
          {form.tagsLoading ? <Text accessibilityLiveRegion="polite" className="mb-sm text-caption text-text-muted">{t("glucose:entry.tagsLoading")}</Text> : null}
          {form.tagsError ? <View className="mb-sm"><Text accessibilityLiveRegion="polite" className="text-caption text-danger">{t("glucose:entry.tagsErrorMessage", { error: form.tagsError })}</Text><Pressable accessibilityRole="button" accessibilityLabel={t("glucose:entry.retryTagsLabel")} onPress={() => { void form.refreshTags(); }} className="min-h-touch-compact justify-center"><Text className="text-caption font-bold text-primary">{t("common:actions.retry")}</Text></Pressable></View> : null}
          <View className="flex-row flex-wrap gap-sm">
            {form.tagOptions.map(({ label: tag, selected }) => {
              return (
                <Pressable key={tag.toLowerCase()} accessibilityRole="button" accessibilityLabel={t("glucose:entry.tagLabel", { name: tag })} accessibilityState={{ selected }} disabled={readOnly} onPress={readOnly ? undefined : () => form.toggleTag(tag)} className={`min-h-touch-compact flex-row items-center gap-xs rounded-pill border px-md py-sm ${selected ? "border-primary bg-surface-muted" : "border-surface-muted bg-surface-muted"}`}>
                  {selected ? <CheckIcon size={sizing["icon-xs"]} color={colors.primary} /> : null}
                  <Text className={`text-caption ${selected ? "font-bold text-primary" : "text-text-muted"}`}>{tag}</Text>
                </Pressable>
              );
            })}
            {!readOnly ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:entry.moreTagsLabel")} accessibilityState={{ expanded: form.tagPickerOpen }} onPress={form.openTagPicker} className="min-h-touch-compact flex-row items-center gap-xs rounded-pill border border-dashed border-border px-md py-sm">
              <Text className="text-caption text-text-muted">{t("glucose:entry.moreTagsButton")}</Text><CaretCircleRightIcon size={sizing["icon-sm"]} color={colors.textMuted} weight="bold" />
            </Pressable> : null}
          </View>

        </View>

        <View className="mb-lg rounded-dialog border border-border bg-surface p-lg">
          <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:entry.notesToggleLabel")} accessibilityState={{ expanded: form.notesOpen }} onPress={form.toggleNotes} className="min-h-touch-compact flex-row items-center gap-sm">
            <NotePencilIcon size={sizing["icon-sm"]} color={colors.textMuted} />
            <Text className="flex-1 text-caption font-bold uppercase tracking-widest text-text-muted">{form.hasNote ? t("glucose:entry.notesAddedHeading") : t("glucose:entry.notesOptionalHeading")}</Text>
            {form.notesOpen ? <CaretUpIcon size={sizing["icon-sm"]} color={colors.textMuted} /> : <CaretDownIcon size={sizing["icon-sm"]} color={colors.textMuted} />}
          </Pressable>
          {form.notesOpen ? (
            <TextInput
              editable={!readOnly}
              accessibilityLabel={t("glucose:entry.notesInputLabel")}
              multiline
              maxLength={128}
              onChangeText={readOnly ? undefined : form.changeNote}
              placeholder={t("glucose:entry.notesPlaceholder")}
              className="mt-md min-h-notes-min rounded-md border border-border bg-surface p-lg text-small text-text"
              value={form.draft.noteInput}
            />
          ) : null}
        </View>

    </>
  );
}

export function GlucoseFormTagPicker({ form }: { form: GlucoseFormFieldsState }) {
  return form.tagPickerOpen ? <GlucoseTagPicker availableTags={form.tagCatalog} selectedTags={form.draft.tags} onCreate={form.createTag} onRename={form.renameTag} onDelete={form.deleteTag} onApply={form.applyTags} onClose={form.closeTagPicker} allowManagement={form.canManageTags} /> : null;
}
