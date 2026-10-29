import { useTranslation } from "react-i18next";
import { Pressable, View, type ViewStyle } from "react-native";
import { CaretLeftIcon, CaretRightIcon } from "phosphor-react-native";
import { Text } from "../../../components/ui/Text";
import { PickerDialog } from "../../../components/PickerDialog";
import { colors, sizing } from "../../../constants/tokens";
import { useGlucoseCalendarPicker } from "../hooks/useGlucoseDateTimePickers";

export { ClockPicker as GlucoseClockPicker } from "../../../components/ClockPicker";

// Seven calendar columns are structural fractions, not arbitrary pixel sizes.
const calendarCellStyle: ViewStyle = { width: `${100 / 7}%` };

export function GlucoseCalendarPicker({ value, onSelect, onClose }: { value: string; onSelect: (date: string) => void; onClose: () => void }) {
  const { t } = useTranslation(["common"]);
  const { calendar, selected, previousMonth, nextMonth } = useGlucoseCalendarPicker(value);
  return (
    <PickerDialog title={t("common:calendar.title")} onClose={onClose}>
      <View className="mb-md flex-row items-center gap-sm">
        <Pressable accessibilityRole="button" accessibilityLabel={t("common:calendar.previousMonthLabel")} onPress={previousMonth} className="size-touch-compact shrink-0 items-center justify-center"><CaretLeftIcon size={sizing["icon-md"]} color={colors.textMuted} /></Pressable>
        <Text variant="small" weight="bold" className="min-w-0 flex-1 text-center">{calendar.label}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("common:calendar.nextMonthLabel")} onPress={nextMonth} className="size-touch-compact shrink-0 items-center justify-center"><CaretRightIcon size={sizing["icon-md"]} color={colors.textMuted} /></Pressable>
      </View>
      <View className="flex-row">
        {(["common:calendar.mondayLabel", "common:calendar.tuesdayLabel", "common:calendar.wednesdayLabel", "common:calendar.thursdayLabel", "common:calendar.fridayLabel", "common:calendar.saturdayLabel", "common:calendar.sundayLabel"] as const).map((day) => <Text key={day} variant="caption" weight="bold" tone="muted" constrained className="min-w-0 flex-1 text-center">{t(day)}</Text>)}
      </View>
      <View className="mt-sm flex-row flex-wrap">
        {calendar.days.map((day, index) => day ? (
          <Pressable key={day.date} accessibilityRole="button" accessibilityLabel={t("common:calendar.chooseDateLabel", { date: day.date })}
            accessibilityState={{ selected: selected === day.date, disabled: day.future }} disabled={day.future}
            onPress={() => { onSelect(day.date); onClose(); }} style={calendarCellStyle}
            className={`min-h-touch-compact items-center justify-center rounded-full ${selected === day.date ? "bg-primary" : "bg-surface"} ${day.future ? "opacity-30" : ""}`}>
            <Text variant="small" weight={selected === day.date ? "bold" : "regular"} tone={selected === day.date ? "inverse" : "default"} constrained>{day.day}</Text>
          </Pressable>
        ) : <View key={`blank-${index}`} className="min-h-touch-compact" style={calendarCellStyle} />)}
      </View>
      <Text variant="caption" tone="muted" className="mt-md">{t("common:calendar.futureHint")}</Text>
    </PickerDialog>
  );
}
