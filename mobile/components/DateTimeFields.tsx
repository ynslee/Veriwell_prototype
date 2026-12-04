import { FormTextInput } from "./FormTextInput";
import { useState, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View, type ViewInstance } from "react-native";
import { CalendarBlankIcon, ClockIcon } from "phosphor-react-native";
import { colors, sizing } from "../constants/tokens";
import { CalendarPicker } from "./CalendarPicker";
import { ClockPicker } from "./ClockPicker";
import { TimeInput } from "./TimeInput";
import { Text } from "./ui/Text";

interface Field {
  value: string;
  label: string;
  inputLabel?: string;
  pickerLabel?: string;
  error?: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
}

export function DateTimeFields({ date, time, dateRef, timeRef, readOnly = false }: {
  date: Field & { placeholder?: string; hint?: string; minimum?: Date };
  time: Field;
  dateRef?: Ref<ViewInstance>;
  timeRef?: Ref<ViewInstance>;
  readOnly?: boolean;
}) {
  const { t } = useTranslation(["common"]);
  const [picker, setPicker] = useState<"date" | "time" | null>(null);
  const closePicker = () => setPicker(null);
  const datePlaceholder = date.placeholder ?? "DD-MM-YYYY";

  return (
    <View className="flex-row flex-wrap gap-md">
      <View ref={dateRef} collapsable={false} className="min-w-0 max-w-full grow shrink-0">
        <Text variant="small" tone="muted" className="mb-sm">{date.label}</Text>
        <View className="min-h-input flex-row items-center rounded-md border border-border bg-surface">
          <FormTextInput
            editable={!readOnly} accessibilityLabel={date.inputLabel ?? date.label} accessibilityHint={date.hint ?? datePlaceholder}
            placeholder={datePlaceholder} value={date.value} onChangeText={readOnly ? undefined : date.onChange} onBlur={date.onBlur}
            className="min-h-input min-w-0 grow shrink pl-md text-small text-text"
          />
          <Pressable accessibilityRole="button" accessibilityLabel={date.pickerLabel ?? t("common:calendar.title")}
            disabled={readOnly} onPress={readOnly ? undefined : () => setPicker("date")} className="size-touch-compact shrink-0 items-center justify-center">
            <CalendarBlankIcon size={sizing["icon-sm"]} color={colors.primary} />
          </Pressable>
        </View>
        <Text variant="caption" tone="muted" className="mt-xs pl-md">{datePlaceholder}</Text>
        {/* Error text fills the field without contributing to its intrinsic width. */}
        {date.error ? <View className="mt-xs flex-row">
          <Text variant="caption" weight="bold" tone="danger" accessibilityLiveRegion="polite" className="w-0 flex-1">{date.error}</Text>
        </View> : null}
      </View>
      <View ref={timeRef} collapsable={false} className="min-w-0 max-w-full grow shrink-0">
        <Text variant="small" tone="muted" className="mb-sm">{time.label}</Text>
        <View className="min-h-input flex-row items-center rounded-md border border-border bg-surface">
          <TimeInput
            editable={!readOnly} accessibilityLabel={time.inputLabel ?? time.label}
            value={time.value} onChangeText={readOnly ? undefined : time.onChange} onBlur={time.onBlur}
            className="min-h-input min-w-0 grow shrink pl-md text-small text-text"
          />
          <Pressable accessibilityRole="button" accessibilityLabel={time.pickerLabel ?? t("common:clock.pickerTitle")}
            disabled={readOnly} onPress={readOnly ? undefined : () => setPicker("time")} className="size-touch-compact shrink-0 items-center justify-center">
            <ClockIcon size={sizing["icon-sm"]} color={colors.primary} />
          </Pressable>
        </View>
        {time.error ? <View className="mt-xs flex-row">
          <Text variant="caption" weight="bold" tone="danger" accessibilityLiveRegion="polite" className="w-0 flex-1">{time.error}</Text>
        </View> : null}
      </View>
      {!readOnly && picker === "date" ? <CalendarPicker value={date.value} onSelect={date.onChange} onClose={closePicker} minimumDate={date.minimum} /> : null}
      {!readOnly && picker === "time" ? <ClockPicker value={time.value} onSelect={time.onChange} onClose={closePicker} /> : null}
    </View>
  );
}
