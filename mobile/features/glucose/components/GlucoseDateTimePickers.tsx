import type { ReactNode } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { CaretLeftIcon, CaretRightIcon, MinusIcon, PlusIcon, XIcon } from "phosphor-react-native";

import { colors } from "../../../constants/theme";
import { useGlucoseCalendarPicker, useGlucoseClockPicker } from "../hooks/useGlucoseDateTimePickers";

function PickerDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-black/30 px-lg">
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss picker" onPress={onClose} className="absolute inset-0" />
        <View accessibilityViewIsModal className="w-full max-w-[360px] rounded-[24px] border border-border bg-surface p-lg">
          <View className="mb-lg flex-row items-center justify-between">
            <Text accessibilityRole="header" className="text-[20px] font-bold text-text">{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close picker" onPress={onClose} className="h-[44px] w-[44px] items-center justify-center"><XIcon size={22} color={colors.textMuted} /></Pressable>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

export function GlucoseCalendarPicker({ value, onSelect, onClose }: { value: string; onSelect: (date: string) => void; onClose: () => void }) {
  const { calendar, selected, previousMonth, nextMonth } = useGlucoseCalendarPicker(value);
  return (
    <PickerDialog title="Choose date" onClose={onClose}>
      <View className="mb-md flex-row items-center justify-between">
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={previousMonth} className="h-[44px] w-[44px] items-center justify-center"><CaretLeftIcon size={22} color={colors.textMuted} /></Pressable>
        <Text className="text-base font-bold text-text">{calendar.label}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={nextMonth} className="h-[44px] w-[44px] items-center justify-center"><CaretRightIcon size={22} color={colors.textMuted} /></Pressable>
      </View>
      <View className="flex-row">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <Text key={day} className="flex-1 text-center text-xs font-bold text-text-muted">{day}</Text>)}
      </View>
      <View className="mt-sm flex-row flex-wrap">
        {calendar.days.map((day, index) => (
          <View key={day?.date ?? `blank-${index}`} className="w-[14.2857%] items-center">
            {day ? <Pressable accessibilityRole="button" accessibilityLabel={`Choose date ${day.date}`} accessibilityState={{ selected: selected === day.date, disabled: day.future }} disabled={day.future} onPress={() => { onSelect(day.date); onClose(); }} className={`h-[40px] w-full items-center justify-center rounded-pill ${selected === day.date ? "bg-primary" : "bg-surface"} ${day.future ? "opacity-30" : ""}`}>
              <Text className={`text-base ${selected === day.date ? "font-bold text-surface" : "text-text"}`}>{day.day}</Text>
            </Pressable> : <View className="h-[40px]" />}
          </View>
        ))}
      </View>
      <Text className="mt-md text-sm text-text-muted">Future dates are unavailable. You can also type the date.</Text>
    </PickerDialog>
  );
}

export function GlucoseClockPicker({ value, onSelect, onClose }: { value: string; onSelect: (time: string) => void; onClose: () => void }) {
  const clock = useGlucoseClockPicker(value);
  return (
    <PickerDialog title="Choose time" onClose={onClose}>
      <View className="mb-md flex-row items-center justify-center gap-sm">
        <Pressable accessibilityRole="button" accessibilityLabel="Choose hours" accessibilityState={{ selected: clock.mode === "hour" }} onPress={clock.chooseHours} className="min-h-[44px] justify-center rounded-md bg-surface-muted px-lg"><Text className={`text-[30px] font-bold ${clock.mode === "hour" ? "text-primary" : "text-text-muted"}`}>{clock.hourLabel}</Text></Pressable>
        <Text className="text-[30px] text-text-muted">:</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose minutes" accessibilityState={{ selected: clock.mode === "minute" }} onPress={clock.chooseMinutes} className="min-h-[44px] justify-center rounded-md bg-surface-muted px-lg"><Text className={`text-[30px] font-bold ${clock.mode === "minute" ? "text-primary" : "text-text-muted"}`}>{clock.minuteLabel}</Text></Pressable>
        <View>
          {clock.periodOptions.map(({ label: period, selected }) => <Pressable key={period} accessibilityRole="button" accessibilityLabel={period} accessibilityState={{ selected }} onPress={() => clock.selectPeriod(period)} className="min-h-[32px] justify-center px-md"><Text className={`font-bold ${selected ? "text-primary" : "text-text-muted"}`}>{period}</Text></Pressable>)}
        </View>
      </View>
      <Text className="mb-sm text-center text-sm text-text-muted">{clock.mode === "hour" ? "Select an hour" : "Select minutes"}</Text>
      <View className="h-[248px] w-[248px] self-center rounded-pill bg-surface-muted">
        <View pointerEvents="none" style={{ position: "absolute", left: 123, top: 40, width: 2, height: 84, backgroundColor: colors.primary, transformOrigin: "bottom", transform: [{ rotate: `${clock.dialValue * 30}deg` }] }} />
        <View pointerEvents="none" className="absolute left-[121px] top-[121px] h-[6px] w-[6px] rounded-pill bg-primary" />
        {clock.dialOptions.map(({ index, label, accessibilityLabel, selected }) => {
          const angle = index * Math.PI / 6;
          return <Pressable key={index} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ selected }} onPress={() => clock.selectDial(index)} className={`absolute h-[40px] w-[40px] items-center justify-center rounded-pill ${selected ? "bg-primary" : "bg-surface-muted"}`} style={{ left: 104 + Math.sin(angle) * 96, top: 104 - Math.cos(angle) * 96 }}><Text className={`text-base font-bold ${selected ? "text-surface" : "text-text"}`}>{label}</Text></Pressable>;
        })}
      </View>
      <View className="mt-md flex-row items-center justify-center gap-lg">
        <Pressable accessibilityRole="button" accessibilityLabel="Subtract one minute" onPress={clock.subtractMinute} className="h-[44px] w-[44px] items-center justify-center rounded-pill bg-surface-muted"><MinusIcon size={20} color={colors.primary} /></Pressable>
        <Text className="text-base font-bold text-text">{clock.time}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Add one minute" onPress={clock.addMinute} className="h-[44px] w-[44px] items-center justify-center rounded-pill bg-surface-muted"><PlusIcon size={20} color={colors.primary} /></Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Confirm time" onPress={() => { onSelect(clock.time); onClose(); }} className="mt-md min-h-[48px] items-center justify-center rounded-md bg-primary"><Text className="text-base font-bold text-surface">Use time</Text></Pressable>
    </PickerDialog>
  );
}
