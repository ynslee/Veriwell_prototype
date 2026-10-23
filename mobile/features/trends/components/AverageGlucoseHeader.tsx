import { Pressable, Text, View } from "react-native";
import type { TrendsView } from "../hooks/useTrends";

export function AverageGlucoseHeader({ model }: { model: TrendsView }) {
  return <View className="mb-xl">
    <View className="flex-row flex-wrap items-center justify-between gap-sm">
      <Text accessibilityRole="header" className="text-[18px] font-medium text-text-muted">Average glucose</Text>
      <View accessibilityLabel="Glucose display unit" className="flex-row rounded-pill bg-surface-muted p-xs">
        {/*TODO: Fix global change of glucose unit */}
        {(["mg/dL", "mmol/L"] as const).map((unit) => <Pressable
          key={unit}
          accessibilityRole="button"
          accessibilityLabel={`Use ${unit} for glucose`}
          accessibilityState={{ selected: model.unit === unit }}
          onPress={() => model.changeUnit(unit)}
          className={`min-h-[44px] justify-center rounded-pill px-md ${model.unit === unit ? "bg-primary" : ""}`}
        >
          <Text className={`text-xs font-semibold ${model.unit === unit ? "text-surface" : "text-text-muted"}`}>{unit}</Text>
        </Pressable>)}
      </View>
    </View>
    <View accessibilityLabel={`Average: ${model.formatValue(model.summary.average)}`} className="mt-md flex-row flex-wrap items-baseline gap-sm">
      <Text className="text-[40px] font-bold tracking-tight text-text">{model.formatNumber(model.summary.average)}</Text>
      <Text className="text-[20px] text-text-muted">{model.unit}</Text>
    </View>
    <Text className="mt-lg text-sm leading-[21px] text-text-muted">Example data · No previous-period comparison</Text>
  </View>;
}
