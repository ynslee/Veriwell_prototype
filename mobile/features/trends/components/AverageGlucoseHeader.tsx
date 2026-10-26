import { View } from "react-native";
import { Text } from "../../../components/ui/Text";
import type { TrendsView } from "../hooks/useTrends";

export function AverageGlucoseHeader({ model }: { model: TrendsView }) {
  return <View className="mb-xl">
    <Text accessibilityRole="header" variant="section-title" weight="semibold" tone="muted">Average glucose</Text>
    <View accessibilityLabel={`Average: ${model.formatValue(model.summary.average)}`} className="mt-md flex-row flex-wrap items-baseline gap-sm">
      <Text variant="metric" weight="bold" className="tracking-tight">{model.formatNumber(model.summary.average)}</Text>
      <Text variant="title" weight="regular" tone="muted">{model.unit}</Text>
    </View>
    <Text variant="small" tone="muted" className="mt-lg">Example data · No previous-period comparison</Text>
  </View>;
}
