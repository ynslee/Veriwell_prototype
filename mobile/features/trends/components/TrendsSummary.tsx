import { Text, View } from "react-native";
import { SectionCard } from "../../../components/SectionCard";
import type { TrendsView } from "../hooks/useTrends";

export function TrendsStatistics({ model }: { model: TrendsView }) {
  return <View className="mb-lg flex-row flex-wrap gap-md">
    {[
      { label: "Lowest recorded", accessibilityLabel: "Lowest", value: model.summary.minimum },
      { label: "Highest recorded", accessibilityLabel: "Highest", value: model.summary.maximum }
    ].map(({ label, accessibilityLabel, value }) => <View key={label} className="min-w-[120px] flex-1 rounded-md border border-border bg-surface p-lg">
      <Text className="text-[15px] font-medium text-text-muted">{label}</Text>
      <Text accessibilityLabel={`${accessibilityLabel}: ${model.formatValue(value)}`} className="mt-md text-[28px] font-semibold text-text">{model.formatNumber(value)}</Text>
      <Text className="mt-xs text-base text-text-muted">{model.unit}</Text>
    </View>)}
  </View>;
}

export function TrendsContexts({ model }: { model: TrendsView }) {
  return <SectionCard title="Glucose by Context" titleStyle={{ fontSize: 20, fontWeight: "600" }}>
    <Text className="mb-lg text-base leading-[23px] text-text-muted">Compare readings recorded at different times.</Text>
    {model.summary.contexts.map((row) => <View key={row.label} className="mb-lg">
      <View className="flex-row flex-wrap items-baseline justify-between gap-sm">
        <Text className="text-base font-medium text-text">{row.label}</Text>
        <Text className="text-base font-medium text-text">{row.count ? model.formatValue(row.average) : "—"}</Text>
      </View>
      <View className="mb-xs mt-sm h-[8px] overflow-hidden rounded-pill bg-surface-muted">
        <View className="h-[8px] rounded-pill bg-primary" style={{ width: `${row.fraction * 100}%` }} />
      </View>
      <Text className="mt-xs text-xs text-text-muted">{row.count} {row.count === 1 ? "measurement" : "measurements"}</Text>
    </View>)}
    <Text className="text-sm leading-[21px] text-text-muted">Averages share the same scale. Readings without a known context are included in the overall summary only.</Text>
  </SectionCard>;
}

export function RecordingActivity({ model }: { model: TrendsView }) {
  return <SectionCard title="Your Recording Activity" titleStyle={{ fontSize: 20, fontWeight: "600" }}>
    <Text className="text-[26px] font-semibold text-text">{model.summary.recordedDays} of {model.summary.days} days recorded</Text>
    <Text className="mt-md text-base leading-[24px] text-text-muted">Your glucose measurements were recorded on {model.summary.recordedDays} {model.summary.recordedDays === 1 ? "day" : "days"} during this period.</Text>
    <Text className="mt-lg text-sm text-text-muted">{model.summary.measurementsPerDay === null ? "—" : model.summary.measurementsPerDay.toFixed(1)} measurements per day on average.</Text>
  </SectionCard>;
}
