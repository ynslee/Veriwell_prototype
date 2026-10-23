import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { CaretLeftIcon, CaretRightIcon, MinusIcon, PlusIcon, XIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, sizing, spacing } from "../../../constants/tokens";
import { clockDialGeometry as dial } from "../../../utils/datePicker";
import { useGlucoseCalendarPicker, useGlucoseClockGesture, useGlucoseClockPicker } from "../hooks/useGlucoseDateTimePickers";

// Seven calendar columns are structural fractions, not arbitrary pixel sizes.
const calendarCellStyle: ViewStyle = { width: `${100 / 7}%` };
const center = dial.diameter / 2;

function PickerDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-black/30">
        <ScrollView className="flex-1 w-full" contentContainerClassName="grow items-center justify-center px-lg py-lg" keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss picker" onPress={onClose} className="absolute inset-0" />
          <View accessibilityViewIsModal className="w-full max-w-dialog-sm rounded-dialog border border-border bg-surface p-lg">
            <View className="mb-lg flex-row items-center gap-sm">
              <Text accessibilityRole="header" variant="title" className="min-w-0 flex-1">{title}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close picker" onPress={onClose} className="size-touch-compact shrink-0 items-center justify-center"><XIcon size={sizing["icon-md"]} color={colors.textMuted} /></Pressable>
            </View>
            {children}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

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

export function GlucoseClockPicker({ value, onSelect, onClose }: { value: string; onSelect: (time: string) => void; onClose: () => void }) {
  const clock = useGlucoseClockPicker(value);
  const { scale, ...dialGesture } = useGlucoseClockGesture(clock);
  return (
    <PickerDialog title="Choose time" onClose={onClose}>
      <View className="mb-md flex-row flex-wrap items-center justify-center gap-sm">
        <Pressable accessibilityRole="button" accessibilityLabel="Choose hours" accessibilityState={{ selected: clock.mode === "hour" }} onPress={clock.chooseHours} className="min-h-touch-compact justify-center rounded-md bg-surface-muted px-lg"><Text variant="headline" weight="bold" tone={clock.mode === "hour" ? "primary" : "muted"} constrained>{clock.hourLabel}</Text></Pressable>
        <Text variant="headline" constrained>:</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose minutes" accessibilityState={{ selected: clock.mode === "minute" }} onPress={clock.chooseMinutes} className="min-h-touch-compact justify-center rounded-md bg-surface-muted px-lg"><Text variant="headline" weight="bold" tone={clock.mode === "minute" ? "primary" : "muted"} constrained>{clock.minuteLabel}</Text></Pressable>
        <View className="gap-xs">
          <Pressable accessibilityRole="button" accessibilityLabel="Add one minute" onPress={clock.addMinute} className="size-touch-compact items-center justify-center rounded-md bg-surface-muted"><PlusIcon size={sizing["icon-sm"]} color={colors.primary} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Subtract one minute" onPress={clock.subtractMinute} className="size-touch-compact items-center justify-center rounded-md bg-surface-muted"><MinusIcon size={sizing["icon-sm"]} color={colors.primary} /></Pressable>
        </View>
      </View>
      <Text variant="caption" tone="muted" className="mb-sm text-center">{clock.mode === "hour" ? "Select an hour" : "Select minutes"}</Text>
      <View {...dialGesture} testID="glucose-clock-dial" className="aspect-square w-full self-center overflow-hidden rounded-full bg-surface-muted" style={{ maxWidth: dial.diameter }}>
        {/* Retain the original drawing and scale it as a unit; touch coordinates are normalized to this same space. */}
        <View pointerEvents="box-none" style={{ width: dial.diameter, height: dial.diameter, transformOrigin: "top left", transform: [{ scale }] }}>
          <View pointerEvents="none" style={{ position: "absolute", left: center - dial.handThickness / 2, top: center - clock.dialRadius, width: dial.handThickness, height: clock.dialRadius, backgroundColor: colors.primary, transformOrigin: "bottom", transform: [{ rotate: `${clock.dialValue * 30}deg` }] }} />
          <View pointerEvents="none" className="absolute rounded-full bg-primary" style={{ left: center - dial.pivotDiameter / 2, top: center - dial.pivotDiameter / 2, width: dial.pivotDiameter, height: dial.pivotDiameter }} />
          {clock.dialOptions.map(({ value, position, radius, label, accessibilityLabel, selected }) => {
            const angle = position * Math.PI / 6;
            const size = radius === dial.innerRadius ? spacing.xxl : spacing["3xl"];
            const style = { width: size, height: size, left: center - size / 2 + Math.sin(angle) * radius, top: center - size / 2 - Math.cos(angle) * radius };
            if (clock.mode === "minute") {
              const tickWidth = selected ? spacing.sm : dial.handThickness;
              const tickHeight = selected ? spacing.sm : dial.pivotDiameter;
              return <View key={value} pointerEvents="none" className="absolute inset-0">
                <View className={selected ? "rounded-full" : ""} style={{ position: "absolute", left: center + Math.sin(angle) * dial.minuteTickRadius - tickWidth / 2, top: center - Math.cos(angle) * dial.minuteTickRadius - tickHeight / 2, width: tickWidth, height: tickHeight, backgroundColor: selected ? colors.primary : colors.textMuted, transform: [{ rotate: `${value * 6}deg` }] }} />
                {value % 5 === 0 && <View className={`absolute size-xxl items-center justify-center rounded-full ${selected ? "bg-primary" : "bg-surface-muted"}`} style={{ left: center - spacing.xxl / 2 + Math.sin(angle) * dial.minuteLabelRadius, top: center - spacing.xxl / 2 - Math.cos(angle) * dial.minuteLabelRadius }}><Text variant="small" weight="bold" tone={selected ? "inverse" : "default"} constrained>{label}</Text></View>}
              </View>;
            }
            return <Pressable key={value} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ selected }} onPress={() => clock.selectDial(value)} className={`absolute items-center justify-center rounded-full ${selected ? "bg-primary" : "bg-surface-muted"}`} style={style}><Text variant="small" weight="bold" tone={selected ? "inverse" : "default"} constrained>{label}</Text></Pressable>;
          })}
          {clock.mode === "minute" && <Svg width={dial.diameter} height={dial.diameter} style={{ position: "absolute", left: 0, top: 0 }}>
            {clock.dialOptions.map(({ value, accessibilityLabel }) => {
              const start = (value * 6 - 3) * Math.PI / 180;
              const end = (value * 6 + 3) * Math.PI / 180;
              const path = `M ${center} ${center} L ${center + Math.sin(start) * center} ${center - Math.cos(start) * center} A ${center} ${center} 0 0 1 ${center + Math.sin(end) * center} ${center - Math.cos(end) * center} Z`;
              return <Path key={value} d={path} fill="transparent" accessible accessibilityLabel={accessibilityLabel} onPress={() => clock.selectDial(value)} />;
            })}
          </Svg>}
        </View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Confirm time" onPress={() => { onSelect(clock.time); onClose(); }} className="mt-md min-h-touch items-center justify-center rounded-md bg-primary"><Text variant="small" weight="bold" tone="inverse" constrained>Use time</Text></Pressable>
    </PickerDialog>
  );
}
