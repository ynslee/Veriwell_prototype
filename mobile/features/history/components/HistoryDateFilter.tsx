import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { CalendarBlankIcon, CaretDownIcon, CheckIcon } from "phosphor-react-native";
import { colors } from "../../../constants/theme";
import type { HistoryFiltersView } from "../hooks/useHistoryFilters";
import { GlucoseCalendarPicker } from "../../glucose/components/GlucoseDateTimePickers";

export function HistoryDateFilter({ filters }: { filters: HistoryFiltersView }) {
  return <>
    <View className="mb-md items-start">
      <Pressable accessibilityRole="button" accessibilityLabel="History date filter" accessibilityState={{ expanded: filters.menuOpen }} onPress={filters.openMenu} className="min-h-[44px] flex-row items-center gap-sm rounded-pill border border-border bg-surface px-md">
        <CalendarBlankIcon size={18} color={colors.textMuted} />
        <Text className="shrink text-[15px] font-extrabold text-text">{filters.dateLabel}</Text>
        <CaretDownIcon size={16} color={colors.textMuted} />
      </Pressable>
    </View>
    {filters.menuOpen || filters.rangeOpen ? <Modal visible={!filters.calendarField} transparent animationType="fade" onRequestClose={filters.rangeOpen ? filters.cancelRange : filters.closeMenu}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} className="flex-1 items-center justify-center bg-black/30 px-lg">
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss history date selection" onPress={filters.rangeOpen ? filters.cancelRange : filters.closeMenu} className="absolute inset-0" />
        <View accessibilityViewIsModal className="w-full max-w-[360px] rounded-[24px] border border-border bg-surface p-lg">
          <Text accessibilityRole="header" className="mb-lg text-[20px] font-bold text-text">{filters.rangeOpen ? "Custom range" : "Filter by date"}</Text>
          {filters.menuOpen ? <>
            {filters.dateOptions.map((option) => <Pressable key={option} accessibilityRole="radio" accessibilityLabel={option} accessibilityState={{ checked: filters.selectedDateOption === option }} onPress={() => filters.selectDateOption(option)} className="min-h-[48px] flex-row items-center justify-between rounded-md px-md">
              <Text className={`text-base ${filters.selectedDateOption === option ? "font-bold text-primary" : "text-text"}`}>{option}</Text>
              {filters.selectedDateOption === option ? <CheckIcon size={20} color={colors.primary} /> : null}
            </Pressable>)}
            <Pressable accessibilityRole="button" accessibilityLabel="Close date filters" onPress={filters.closeMenu} className="mt-md min-h-[44px] items-center justify-center"><Text className="text-base font-bold text-text-muted">Cancel</Text></Pressable>
          </> : <>
            {(["start", "end"] as const).map((field) => <View key={field} className="mb-lg">
              <Text className="mb-sm text-base font-bold text-text">{field === "start" ? "Start date" : "End date"}</Text>
              <View className="flex-row items-center rounded-md border border-border bg-surface">
                <TextInput accessibilityLabel={`History ${field} date`} accessibilityHint="Date format: DD-MM-YYYY" placeholder="DD-MM-YYYY" value={filters.draft[field]} onChangeText={(value) => filters.changeDate(field, value)} className="min-h-[52px] min-w-0 flex-1 px-md text-base text-text" />
                <Pressable accessibilityRole="button" accessibilityLabel={`Choose history ${field} date`} onPress={() => filters.openCalendar(field)} className="h-[48px] w-[48px] items-center justify-center"><CalendarBlankIcon size={22} color={colors.primary} /></Pressable>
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
