import { FormTextInput } from "./FormTextInput";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Pressable, View, type TextInputProps } from "react-native";
import { colors, fontScaling, sizing, typography } from "../constants/tokens";
import { useTimePreferences } from "../hooks/useTimePreferences";
import { canonicalClockTime, clockInputParts, parseClockTime } from "../utils/time";
import { Text } from "./ui/Text";

/** Displays the preference while emitting canonical HH:mm (or an invalid draft). */
export function TimeInput({ value = "", onChangeText, editable = true, className, ...props }: TextInputProps) {
  const { t } = useTranslation(["common"]);
  const { timeFormat } = useTimePreferences();
  const [draft, setDraft] = useState(() => ({ value, timeFormat, ...clockInputParts(value, timeFormat) }));
  // A picker, external edit or format change replaces the display without editing the value.
  if (draft.value !== value || draft.timeFormat !== timeFormat) {
    setDraft({ value, timeFormat, ...clockInputParts(value, timeFormat) });
  }
  const change = (text: string, period: "AM" | "PM") => {
    const candidate = timeFormat === "12h" ? `${text} ${period}` : text;
    const parsed = parseClockTime(candidate);
    const next = parsed ? canonicalClockTime(parsed.hour, parsed.minute) : candidate;
    setDraft({ value: next, timeFormat, text, period });
    onChangeText?.(next);
  };
  return <View className="min-w-context-tile flex-1 flex-row flex-wrap items-center gap-xs">
    <FormTextInput {...props} value={draft.text} editable={editable} onChangeText={(text) => {
      if (/^[\d:]*$/.test(text)) change(text, draft.period);
    }}
      accessibilityHint={timeFormat === "12h" ? t("common:clock.twelveHourHint") : t("common:clock.twentyFourHourHint")}
      placeholder={props.placeholder ?? (timeFormat === "12h" ? t("common:clock.twelveHourPlaceholder") : t("common:clock.twentyFourHourPlaceholder"))}
      keyboardType="numbers-and-punctuation" autoCorrect={false}
      allowFontScaling={props.allowFontScaling ?? true} maxFontSizeMultiplier={props.maxFontSizeMultiplier ?? fontScaling.constrainedMax}
      placeholderTextColor={props.placeholderTextColor ?? colors.disabled}
      className={className ?? "min-h-input min-w-0 flex-1 text-text"}
      style={[{ minWidth: sizing["touch-compact"], fontSize: typography.body.size, lineHeight: typography.body.lineHeight }, props.style]} />
    {timeFormat === "12h" ? <Pressable accessibilityRole="button" accessibilityLabel={t("common:clock.periodLabel", { label: props.accessibilityLabel ?? t("common:clock.inputLabel") })}
      accessibilityHint={t("common:clock.togglePeriodHint")} accessibilityState={{ disabled: !editable }} disabled={!editable}
      onPress={() => change(draft.text, draft.period === "AM" ? "PM" : "AM")}
      className="min-h-touch-compact min-w-touch-compact items-center justify-center rounded-sm px-xs">
      <Text variant="small" weight="bold" tone={editable ? "primary" : "muted"} constrained>{draft.period === "AM" ? t("common:clock.amLabel") : t("common:clock.pmLabel")}</Text>
    </Pressable> : null}
  </View>;
}
