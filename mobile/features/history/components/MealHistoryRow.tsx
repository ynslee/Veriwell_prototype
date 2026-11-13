import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";
import type { Meal } from "../../meals";
import { useTimePreferences } from "../../../hooks/useTimePreferences";
import AppIcon from "../../../components/icons/AppIcon";
import { Text } from "../../../components/ui/Text";
import { colors, sizing, spacing } from "../../../constants/tokens";
import { formatNumber } from "../../../src/i18n/format";

export function MealHistoryRow({ meal, onPress, showLine }: { meal: Meal; onPress: () => void; showLine: boolean }) {
  const { t } = useTranslation(["history"]);
  const { formatTime } = useTimePreferences();
  const carbs = meal.nutrition.nutrients.find(row => row.component.code === "CHOAVL");
  const description = !carbs || carbs.completeness === "unavailable" ? t("history:meals.carbsUnavailable")
    : t(carbs.completeness === "complete" ? "history:meals.carbs" : "history:meals.knownCarbs", { grams: formatNumber(Number(carbs.value ?? carbs.knownSubtotal), { maximumFractionDigits: 1 }) });
  return <Pressable accessibilityRole="button" accessibilityLabel={t("history:meals.viewLabel", { name: meal.name })} onPress={onPress} className="min-h-touch flex-row flex-wrap items-start gap-sm px-lg pt-md">
    <Text variant="body" weight="bold" tone="muted" constrained className="max-w-full shrink pt-sm" style={{ fontVariant: ["tabular-nums"] }}>{formatTime(meal.loggedAt)}</Text>
    <View className="min-w-0 flex-1 basis-2/3 flex-row items-stretch gap-xs">
      <View className="w-3xl shrink-0 items-center">
        <View className="size-icon-hero shrink-0 items-center justify-center rounded-full bg-surface-muted"><AppIcon name="meal" size={sizing["icon-md"]} color={colors.accent} /></View>
        {/* Match the reading timeline's device hairline connector. */}
        {showLine ? <View className="flex-1 bg-border" style={{ width: StyleSheet.hairlineWidth }} /> : null}
      </View>
      <View className="min-h-5xl min-w-0 flex-1 gap-xs border-b border-border pb-md pt-sm" style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>
        <Text variant="small" weight="black" constrained>{meal.name}</Text>
        <Text variant="small" weight="semibold" tone="muted">{description}</Text>
      </View>
      <CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} style={{ marginTop: spacing.xs }} />
    </View>
  </Pressable>;
}
