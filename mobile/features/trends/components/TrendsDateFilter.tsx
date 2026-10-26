import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { CalendarBlankIcon, CaretDownIcon, CheckIcon } from "phosphor-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "../../../components/ui/Text";
import { colors, fontScaling, sizing, typography } from "../../../constants/tokens";
import type { TrendsView } from "../hooks/useTrends";
import { GlucoseCalendarPicker } from "../../glucose/components/GlucoseDateTimePickers";

export function TrendsDateFilter({ filters }: { filters: TrendsView }) {
  return <>
    <View className="mb-lg flex-row flex-wrap items-center justify-between gap-sm">
      <Pressable accessibilityRole="button" accessibilityLabel="Trends date filter" accessibilityState={{ expanded: filters.menuOpen }} onPress={filters.openMenu} className="min-h-input shrink flex-row items-center gap-md py-sm">
        <CalendarBlankIcon size={sizing["icon-md"]} color={colors.textMuted} />
        <Text variant="section-title" weight="semibold" constrained className="min-w-0 shrink">{filters.dateLabel}</Text>
        <CaretDownIcon size={sizing["icon-xs"]} color={colors.textMuted} />
      </Pressable>
      <Text variant="section-title" weight="semibold">Glucose</Text>
    </View>
    {filters.menuOpen || filters.rangeOpen ? <Modal visible={!filters.calendarField} transparent animationType="fade" onRequestClose={filters.rangeOpen ? filters.cancelRange : filters.closeMenu}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} className="flex-1 bg-black/30">
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss trends date selection" onPress={filters.rangeOpen ? filters.cancelRange : filters.closeMenu} className="absolute inset-0" />
        <SafeAreaView className="flex-1 items-center justify-center px-lg py-lg" style={{ pointerEvents: "box-none" }}>
          {/* Keep the dialog inside the available window; scroll only its contents. */}
          <View accessibilityViewIsModal className="w-full max-w-dialog-sm overflow-hidden rounded-dialog border border-border bg-surface" style={{ maxHeight: "85%" }}>
            <ScrollView testID="trends-date-dialog-scroll" className="w-full shrink grow-0" contentContainerClassName="p-lg" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
              <Text accessibilityRole="header" variant="title" weight="bold" className="mb-lg">{filters.rangeOpen ? "Custom range" : "Filter by date"}</Text>
              {filters.menuOpen ? <>
                {filters.dateOptions.map((option) => <Pressable key={option} accessibilityRole="radio" accessibilityLabel={option} accessibilityState={{ checked: filters.range.kind === option }} onPress={() => filters.selectDateOption(option)} className="min-h-touch flex-row items-center justify-between gap-sm rounded-md px-md py-sm">
                  <Text variant="body-lg" weight={filters.range.kind === option ? "bold" : "regular"} tone={filters.range.kind === option ? "primary" : "default"} constrained className="min-w-0 shrink">{option}</Text>
                  {filters.range.kind === option ? <CheckIcon size={sizing["icon-sm"]} color={colors.primary} /> : null}
                </Pressable>)}
                <Pressable accessibilityRole="button" accessibilityLabel="Close date filters" onPress={filters.closeMenu} className="mt-md min-h-touch-compact items-center justify-center"><Text variant="body-lg" weight="bold" tone="muted" constrained>Cancel</Text></Pressable>
              </> : <>
                {(["start", "end"] as const).map((field) => <View key={field} className="mb-lg">
                  <Text variant="body-lg" weight="bold" className="mb-sm">{field === "start" ? "Start date" : "End date"}</Text>
                  <View className="flex-row items-center rounded-md border border-border bg-surface">
                    <TextInput accessibilityLabel={`Trends ${field} date`} accessibilityHint="Date format: DD-MM-YYYY" placeholder="DD-MM-YYYY" allowFontScaling maxFontSizeMultiplier={fontScaling.constrainedMax} style={{ fontSize: typography["body-lg"].size, lineHeight: typography["body-lg"].lineHeight }} value={filters.draft[field]} onChangeText={(value) => filters.changeDate(field, value)} className="min-h-input min-w-0 flex-1 px-md py-sm text-text" />
                    <Pressable accessibilityRole="button" accessibilityLabel={`Choose trends ${field} date`} onPress={() => filters.openCalendar(field)} className="size-touch shrink-0 items-center justify-center"><CalendarBlankIcon size={sizing["icon-md"]} color={colors.primary} /></Pressable>
                  </View>
                  <Text variant="caption" tone="muted" className="mt-xs">DD-MM-YYYY</Text>
                  {filters.errors[field] ? <Text accessibilityRole="alert" variant="small" weight="bold" tone="danger" className="mt-xs">{filters.errors[field]}</Text> : null}
                </View>)}
                <View className="flex-row flex-wrap gap-sm">
                  <Pressable accessibilityRole="button" accessibilityLabel="Cancel custom range" onPress={filters.cancelRange} className="min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md bg-surface-muted"><Text variant="body-lg" weight="bold" constrained className="text-center">Cancel</Text></Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Apply custom range" onPress={filters.applyRange} className="min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md bg-primary"><Text variant="body-lg" weight="bold" tone="inverse" constrained className="text-center">Apply</Text></Pressable>
                </View>
              </>}
            </ScrollView>
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal> : null}
    {filters.calendarField ? <GlucoseCalendarPicker value={filters.draft[filters.calendarField]} onSelect={filters.selectCalendarDate} onClose={filters.closeCalendar} /> : null}
  </>;
}
