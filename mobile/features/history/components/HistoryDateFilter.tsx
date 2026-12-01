import { FormTextInput } from "../../../components/FormTextInput";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CalendarBlankIcon, CaretDownIcon, CheckIcon } from "phosphor-react-native";
import { Text } from "../../../components/ui/Text";
import { colors, fontScaling, sizing, typography } from "../../../constants/tokens";
import type { HistoryFiltersView } from "../hooks/useHistoryFilters";
import { CalendarPicker } from "../../../components/CalendarPicker";

export function HistoryDateFilter({ filters }: { filters: HistoryFiltersView }) {
  const { t } = useTranslation(["history","common"]);
  return <>
    <View className="mb-md items-start">
      <Pressable accessibilityRole="button" accessibilityLabel={t("history:filters.dateLabel")} accessibilityState={{ expanded: filters.menuOpen }} onPress={filters.openMenu} className="min-h-touch-compact max-w-full flex-row items-center gap-sm rounded-full border border-border bg-surface px-md py-sm">
        <CalendarBlankIcon size={sizing["icon-sm"]} color={colors.textMuted} />
        <Text variant="body" weight="extrabold" constrained className="min-w-0 shrink">{filters.dateLabel}</Text>
        <CaretDownIcon size={sizing["icon-xs"]} color={colors.textMuted} />
      </Pressable>
    </View>
    {filters.menuOpen || filters.rangeOpen ? <Modal visible={!filters.calendarField} transparent animationType="fade" onRequestClose={filters.rangeOpen ? filters.cancelRange : filters.closeMenu}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} className="flex-1 bg-black/30">
        <Pressable accessibilityRole="button" accessibilityLabel={t("history:filters.dismissLabel")} onPress={filters.rangeOpen ? filters.cancelRange : filters.closeMenu} className="absolute inset-0" />
        <SafeAreaView className="flex-1 items-center justify-center px-lg py-lg" style={{ pointerEvents: "box-none" }}>
          {/* Match the tag dialog's parent-relative ceiling; only overflowing content scrolls. */}
          <View accessibilityViewIsModal className="w-full max-w-dialog-sm overflow-hidden rounded-dialog border border-border bg-surface" style={{ maxHeight: "85%" }}>
            <ScrollView testID="history-date-dialog-scroll" className="w-full shrink grow-0" contentContainerClassName="p-lg" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
              <Text accessibilityRole="header" variant="title" className="mb-lg">{filters.rangeOpen ? t("history:filters.customTitle") : t("history:filters.dateTitle")}</Text>
              {filters.menuOpen ? <>
                {filters.dateOptions.map(({ value: option, label }) => <Pressable key={option} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: filters.selectedDateOption === option }} onPress={() => filters.selectDateOption(option)} className="min-h-touch flex-row items-center justify-between gap-sm rounded-md px-md py-sm">
                  <Text variant="small" weight={filters.selectedDateOption === option ? "bold" : "regular"} tone={filters.selectedDateOption === option ? "primary" : "default"} constrained className="min-w-0 shrink">{label}</Text>
                  {filters.selectedDateOption === option ? <CheckIcon size={sizing["icon-sm"]} color={colors.primary} /> : null}
                </Pressable>)}
                <Pressable accessibilityRole="button" accessibilityLabel={t("history:filters.closeLabel")} onPress={filters.closeMenu} className="mt-md min-h-touch-compact items-center justify-center px-md py-sm"><Text variant="small" weight="bold" tone="muted" constrained className="text-center">{t("common:actions.cancel")}</Text></Pressable>
              </> : <>
                {(["start", "end"] as const).map((field) => <View key={field} className="mb-lg">
                  <Text variant="small" weight="bold" className="mb-sm">{field === "start" ? t("history:filters.startLabel") : t("history:filters.endLabel")}</Text>
                  <View className="flex-row items-center rounded-md border border-border bg-surface">
                    <FormTextInput accessibilityLabel={field === "start" ? t("history:filters.startInputLabel") : t("history:filters.endInputLabel")} accessibilityHint={t("history:filters.dateHint")} placeholder={t("history:filters.datePlaceholder")} allowFontScaling maxFontSizeMultiplier={fontScaling.constrainedMax} value={filters.draft[field]} onChangeText={(value) => filters.changeDate(field, value)} className="min-h-input min-w-0 flex-1 px-md py-sm text-text" style={{ fontSize: typography.small.size, lineHeight: typography.small.lineHeight }} />
                    <Pressable accessibilityRole="button" accessibilityLabel={field === "start" ? t("history:filters.startCalendarLabel") : t("history:filters.endCalendarLabel")} onPress={() => filters.openCalendar(field)} className="size-touch shrink-0 items-center justify-center"><CalendarBlankIcon size={sizing["icon-md"]} color={colors.primary} /></Pressable>
                  </View>
                  <Text variant="caption" tone="muted" className="mt-xs">{t("history:filters.datePlaceholder")}</Text>
                  {filters.errors[field] ? <Text accessibilityRole="alert" variant="caption" weight="bold" tone="danger" className="mt-xs">{filters.errors[field]}</Text> : null}
                </View>)}
                <View className="flex-row flex-wrap gap-sm">
                  <Pressable accessibilityRole="button" accessibilityLabel={t("history:filters.cancelLabel")} onPress={filters.cancelRange} className="min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md bg-surface-muted px-md py-sm"><Text variant="small" weight="bold" constrained className="text-center">{t("common:actions.cancel")}</Text></Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={t("history:filters.applyLabel")} onPress={filters.applyRange} className="min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md bg-primary px-md py-sm"><Text variant="small" weight="bold" tone="inverse" constrained className="text-center">{t("common:actions.apply")}</Text></Pressable>
                </View>
              </>}
            </ScrollView>
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal> : null}
    {filters.calendarField ? <CalendarPicker value={filters.draft[filters.calendarField]} onSelect={filters.selectCalendarDate} onClose={filters.closeCalendar} /> : null}
  </>;
}
