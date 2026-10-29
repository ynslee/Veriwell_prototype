import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ArrowDownRightIcon, ArrowUpRightIcon } from "phosphor-react-native";
import { colors, sizing } from "../../../constants/tokens";
import { Text } from "../../../components/ui/Text";
import type { TrendsView } from "../hooks/useTrends";

export function TrendsContextComparison({ row, model }: { row: TrendsView["contextComparisons"][number]; model: TrendsView }) {
  const { t } = useTranslation(["trends"]);
  const DirectionIcon = row.difference !== null && row.difference < 0 ? ArrowDownRightIcon : ArrowUpRightIcon;
  return <View testID={`context-comparison-${row.key}`} className="border-b border-border py-lg">
    <View className="flex-row items-start justify-between gap-md">
      <View className="min-w-0 flex-1">
        <Text variant="section-title" weight="regular">{row.label}</Text>
        <Text variant="small" tone="muted" className="mt-xs" accessibilityHint={t("trends:contexts.recordingDaysHint", { count: row.current.recordedDays, previousDays: row.previous.recordedDays })}>{t("trends:contexts.readings", { count: row.current.count })}</Text>
        {row.previous.count > 0 ? <View className="mt-xs flex-row flex-wrap gap-xs">
          <Text variant="small" tone="muted" accessibilityLabel={t("trends:contexts.previousValueLabel", { label: row.label, value: model.formatValue(row.previous.average) })}>{t("trends:contexts.previousValue", { value: model.formatValue(row.previous.average) })}</Text>
          <Text variant="small" tone="muted">{t("trends:contexts.previousCount", { count: row.previous.count })}</Text>
        </View> : <Text variant="small" tone="muted" className="mt-xs">{t("trends:contexts.emptyPreviousMessage")}</Text>}
        {row.current.count === 0 ? <Text variant="small" tone="muted" className="mt-xs">{t("trends:contexts.emptyCurrentMessage")}</Text> : null}
      </View>
      <View className="shrink items-end gap-sm">
        <View accessibilityLabel={t("trends:contexts.currentValueLabel", { label: row.label, value: model.formatValue(row.current.average) })} className="flex-row flex-wrap items-baseline justify-end gap-xs">
          <Text variant="page-title" weight="semibold">{model.formatNumber(row.current.average)}</Text>
          {row.current.average !== null ? <Text variant="small" tone="muted">{model.unit}</Text> : null}
        </View>
        {row.level >= 2 && !row.concentrated ? <View className="flex-row items-center justify-end gap-xs">
          {row.difference !== null && model.formatNumber(Math.abs(row.difference)) !== model.formatNumber(0) ? <DirectionIcon size={sizing["icon-xs"]} color={colors.textMuted} /> : null}
          <Text testID={`context-change-${row.key}`} variant="small" weight={row.level === 3 ? "semibold" : "regular"} tone="muted" className="shrink text-right">{model.formatDifference(row.difference, false)}</Text>
        </View> : null}
      </View>
    </View>
  </View>;
}
