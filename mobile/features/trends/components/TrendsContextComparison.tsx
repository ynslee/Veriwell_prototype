import { View } from "react-native";
import { ArrowDownRightIcon, ArrowUpRightIcon } from "phosphor-react-native";
import { colors, sizing } from "../../../constants/tokens";
import { Text } from "../../../components/ui/Text";
import type { TrendsView } from "../hooks/useTrends";

export function TrendsContextComparison({ row, model }: { row: TrendsView["contextComparisons"][number]; model: TrendsView }) {
  const DirectionIcon = row.difference !== null && row.difference < 0 ? ArrowDownRightIcon : ArrowUpRightIcon;
  return <View testID={`context-comparison-${row.key}`} className="border-b border-border py-lg">
    <View className="flex-row items-start justify-between gap-md">
      <View className="min-w-0 flex-1">
        <Text variant="section-title" weight="regular">{row.label}</Text>
        <Text variant="small" tone="muted" className="mt-xs" accessibilityHint={`${row.current.recordedDays} recording days this period; ${row.previous.recordedDays} previously.`}>{row.current.count} {row.current.count === 1 ? "reading" : "readings"}</Text>
        {row.previous.count > 0 ? <View className="mt-xs flex-row flex-wrap gap-xs">
          <Text variant="small" tone="muted" accessibilityLabel={`${row.label} previous average: ${model.formatValue(row.previous.average)}`}>Previous: {model.formatValue(row.previous.average)}</Text>
          <Text variant="small" tone="muted">· {row.previous.count} {row.previous.count === 1 ? "reading" : "readings"}</Text>
        </View> : <Text variant="small" tone="muted" className="mt-xs">No previous data</Text>}
        {row.current.count === 0 ? <Text variant="small" tone="muted" className="mt-xs">No current data</Text> : null}
      </View>
      <View className="shrink items-end gap-sm">
        <View accessibilityLabel={`${row.label} current average: ${model.formatValue(row.current.average)}`} className="flex-row flex-wrap items-baseline justify-end gap-xs">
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
