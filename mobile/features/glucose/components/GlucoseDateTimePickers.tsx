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
  const { calendar, selected, previousMonth, nextMonth } = useGlucoseCalendarPicker(value);
  return (
    <PickerDialog title="Choose date" onClose={onClose}>
      <View className="mb-md flex-row items-center gap-sm">
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={previousMonth} className="size-touch-compact shrink-0 items-center justify-center"><CaretLeftIcon size={sizing["icon-md"]} color={colors.textMuted} /></Pressable>
        <Text variant="small" weight="bold" className="min-w-0 flex-1 text-center">{calendar.label}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={nextMonth} className="size-touch-compact shrink-0 items-center justify-center"><CaretRightIcon size={sizing["icon-md"]} color={colors.textMuted} /></Pressable>
      </View>
      <View className="flex-row">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <Text key={day} variant="caption" weight="bold" tone="muted" constrained className="min-w-0 flex-1 text-center">{day}</Text>)}
      </View>
      <View className="mt-sm flex-row flex-wrap">
        {calendar.days.map((day, index) => day ? (
          <Pressable key={day.date} accessibilityRole="button" accessibilityLabel={`Choose date ${day.date}`}
            accessibilityState={{ selected: selected === day.date, disabled: day.future }} disabled={day.future}
            onPress={() => { onSelect(day.date); onClose(); }} style={calendarCellStyle}
            className={`min-h-touch-compact items-center justify-center rounded-full ${selected === day.date ? "bg-primary" : "bg-surface"} ${day.future ? "opacity-30" : ""}`}>
            <Text variant="small" weight={selected === day.date ? "bold" : "regular"} tone={selected === day.date ? "inverse" : "default"} constrained>{day.day}</Text>
          </Pressable>
        ) : <View key={`blank-${index}`} className="min-h-touch-compact" style={calendarCellStyle} />)}
      </View>
      <Text variant="caption" tone="muted" className="mt-md">Future dates are unavailable. You can also type the date.</Text>
    </PickerDialog>
  );
}
