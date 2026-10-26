import { View } from "react-native";
import { TrendsInfo } from "./TrendsInfo";
import { Text } from "../../../components/ui/Text";
import type { TrendsView } from "../hooks/useTrends";

export function AverageGlucoseHeader({ model }: { model: TrendsView }) {
  const { comparison, summary } = model;
  return <View className="mb-xl">
    <Text accessibilityRole="header" variant="title" weight="bold">Average recorded glucose</Text>
    <View accessibilityLabel={`Average: ${model.formatValue(summary.average)}`} className="mt-md flex-row flex-wrap items-baseline gap-sm">
      <Text variant="reading" weight="bold" className="tracking-tight">{model.formatNumber(summary.average)}</Text>
      <Text variant="headline" weight="regular" tone="muted">{model.unit}</Text>
    </View>
    <Text variant="body-lg" tone="muted" className="mt-sm">{summary.count} {summary.count === 1 ? "reading" : "readings"} across {summary.recordedDays} recording {summary.recordedDays === 1 ? "day" : "days"}.</Text>
    {comparison.previous.count > 0 ? <Text variant="body-lg" className="mt-lg">Previous period: {model.formatValue(comparison.previous.average)} · {comparison.previous.count} {comparison.previous.count === 1 ? "reading" : "readings"} across {comparison.previous.recordedDays} recording {comparison.previous.recordedDays === 1 ? "day" : "days"}.</Text>
      : <Text variant="small" tone="muted" className="mt-md">No readings in the previous period.</Text>}
    {comparison.level >= 2 && !comparison.concentrated ? <Text variant={comparison.level === 3 ? "section-title" : "body"} weight={comparison.level === 3 ? "semibold" : "regular"} className="mt-md">
      {model.comparisonText}
    </Text> : null}
    {model.comparisonInfo ? <View testID="average-comparison-callout" className="mt-md">
      <TrendsInfo key={`${model.dateLabel}-${model.comparisonInfo.explanation}`} label={model.comparisonInfo.label} accessibilityLabel="About average glucose comparison" explanation={model.comparisonInfo.explanation} />
    </View> : null}
    <Text variant="caption" tone="muted" className="mt-lg">Example data · Illustrative comparison only</Text>
  </View>;
}
