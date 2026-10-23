import { Pressable, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import type { TrendsView } from "../hooks/useTrends";

export function AverageGlucoseHeader({ model }: { model: TrendsView }) {
  return <View className="mb-xl">
    <View className="flex-row flex-wrap items-center justify-between gap-sm">
      <Text accessibilityRole="header" variant="section-title" weight="semibold" tone="muted">Average glucose</Text>
      <View accessibilityLabel="Glucose display unit" className="flex-row rounded-pill bg-surface-muted p-xs">
        {/* TODO: Fix global change of glucose unit. */}
        {(["mg/dL", "mmol/L"] as const).map((unit) => <Pressable
          key={unit}
          accessibilityRole="button"
          accessibilityLabel={`Use ${unit} for glucose`}
          accessibilityState={{ selected: model.unit === unit }}
          onPress={() => model.changeUnit(unit)}
          className={`min-h-touch-compact justify-center rounded-pill px-md ${model.unit === unit ? "bg-primary" : ""}`}
        >
          <Text variant="caption" weight="semibold" tone={model.unit === unit ? "inverse" : "muted"} constrained>{unit}</Text>
        </Pressable>)}
      </View>
    </View>
    <View accessibilityLabel={`Average: ${model.formatValue(model.summary.average)}`} className="mt-md flex-row flex-wrap items-baseline gap-sm">
      <Text variant="metric" weight="bold" className="tracking-tight">{model.formatNumber(model.summary.average)}</Text>
      <Text variant="title" weight="regular" tone="muted">{model.unit}</Text>
    </View>
    <Text variant="small" tone="muted" className="mt-lg">Example data · No previous-period comparison</Text>
  </View>;
}
