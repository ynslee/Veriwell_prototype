import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { CalendarBlankIcon, CaretDownIcon, CheckIcon } from "phosphor-react-native";
import { colors } from "../../../constants/theme";
import type { TrendsView } from "../hooks/useTrends";
import { GlucoseCalendarPicker } from "../../glucose/components/GlucoseDateTimePickers";

export function TrendsDateFilter({ filters }: { filters: TrendsView }) {
  return <>
    <View className="mb-lg flex-row flex-wrap items-center justify-between gap-sm">
      <Pressable accessibilityRole="button" accessibilityLabel="Trends date filter" accessibilityState={{ expanded: filters.menuOpen }} onPress={filters.openMenu} className="min-h-[52px] shrink flex-row items-center gap-md py-sm">
        <CalendarBlankIcon size={22} color={colors.textMuted} />
        <Text className="shrink text-[18px] font-medium text-text">{filters.dateLabel}</Text>
        <CaretDownIcon size={18} color={colors.textMuted} />
      </Pressable>
      <Text className="text-[18px] font-medium text-text">Glucose</Text>
    </View>
    {filters.menuOpen || filters.rangeOpen ? <Modal visible={!filters.calendarField} transparent animationType="fade" onRequestClose={filters.rangeOpen ? filters.cancelRange : filters.closeMenu}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} className="flex-1 items-center justify-center bg-black/30 px-lg">
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss trends date selection" onPress={filters.rangeOpen ? filters.cancelRange : filters.closeMenu} className="absolute inset-0" />
        <View accessibilityViewIsModal className="w-full max-w-[360px] rounded-[24px] border border-border bg-surface p-lg">
          <Text accessibilityRole="header" className="mb-lg text-[20px] font-bold text-text">{filters.rangeOpen ? "Custom range" : "Filter by date"}</Text>
          {filters.menuOpen ? <>
            {filters.dateOptions.map((option) => <Pressable key={option} accessibilityRole="radio" accessibilityLabel={option} accessibilityState={{ checked: filters.range.kind === option }} onPress={() => filters.selectDateOption(option)} className="min-h-[48px] flex-row items-center justify-between rounded-md px-md">
              <Text className={`text-base ${filters.range.kind === option ? "font-bold text-primary" : "text-text"}`}>{option}</Text>
              {filters.range.kind === option ? <CheckIcon size={20} color={colors.primary} /> : null}
            </Pressable>)}
            <Pressable accessibilityRole="button" accessibilityLabel="Close date filters" onPress={filters.closeMenu} className="mt-md min-h-[44px] items-center justify-center"><Text className="text-base font-bold text-text-muted">Cancel</Text></Pressable>
          </> : <>
            {(["start", "end"] as const).map((field) => <View key={field} className="mb-lg">
              <Text className="mb-sm text-base font-bold text-text">{field === "start" ? "Start date" : "End date"}</Text>
              <View className="flex-row items-center rounded-md border border-border bg-surface">
                <TextInput accessibilityLabel={`Trends ${field} date`} accessibilityHint="Date format: DD-MM-YYYY" placeholder="DD-MM-YYYY" value={filters.draft[field]} onChangeText={(value) => filters.changeDate(field, value)} className="min-h-[52px] min-w-0 flex-1 px-md text-base text-text" />
                <Pressable accessibilityRole="button" accessibilityLabel={`Choose trends ${field} date`} onPress={() => filters.openCalendar(field)} className="h-[48px] w-[48px] items-center justify-center"><CalendarBlankIcon size={22} color={colors.primary} /></Pressable>
              </View>
              <Text className="mt-xs text-xs text-text-muted">DD-MM-YYYY</Text>
              {filters.errors[field] ? <Text accessibilityRole="alert" className="mt-xs text-sm font-bold text-danger">{filters.errors[field]}</Text> : null}
            </View>)}
            <View className="flex-row gap-sm">
              <Pressable accessibilityRole="button" accessibilityLabel="Cancel custom range" onPress={filters.cancelRange} className="min-h-[48px] flex-1 items-center justify-center rounded-md bg-surface-muted"><Text className="text-base font-bold text-text">Cancel</Text></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Apply custom range" onPress={filters.applyRange} className="min-h-[48px] flex-1 items-center justify-center rounded-md bg-primary"><Text className="text-base font-bold text-surface">Apply</Text></Pressable>
            </View>
          </>}
        </View>
      </KeyboardAvoidingView>
    </Modal> : null}
    {filters.calendarField ? <GlucoseCalendarPicker value={filters.draft[filters.calendarField]} onSelect={filters.selectCalendarDate} onClose={filters.closeCalendar} /> : null}
  </>;
}
