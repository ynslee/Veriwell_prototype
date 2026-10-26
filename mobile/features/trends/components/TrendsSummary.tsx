import { View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { fontWeights, typography } from "../../../constants/tokens";
import { SectionCard } from "../../../components/SectionCard";
import type { TrendsView } from "../hooks/useTrends";

export function TrendsStatistics({ model }: { model: TrendsView }) {
  const { fontScale } = useBreakpoint();
  return <View className="mb-lg flex-row flex-wrap gap-md">
    {[
      { label: "Lowest recorded", accessibilityLabel: "Lowest", value: model.summary.minimum },
      { label: "Highest recorded", accessibilityLabel: "Highest", value: model.summary.maximum }
    ].map(({ label, accessibilityLabel, value }) => <View key={label} className={`min-w-0 flex-1 rounded-md border border-border bg-surface p-lg ${fontScale > 1 ? "basis-full" : "basis-1/3"}`}>
      <Text variant="body" weight="semibold" tone="muted">{label}</Text>
      <Text accessibilityLabel={`${accessibilityLabel}: ${model.formatValue(value)}`} variant="page-title" weight="semibold" className="mt-md">{model.formatNumber(value)}</Text>
      <Text variant="body-lg" tone="muted" className="mt-xs">{model.unit}</Text>
    </View>)}
  </View>;
}

export function TrendsContexts({ model }: { model: TrendsView }) {
  return <SectionCard title="Glucose by Context" titleStyle={sectionTitleStyle}>
    <Text variant="body-lg" tone="muted" className="mb-lg">Compare readings recorded at different times.</Text>
    {model.summary.contexts.map((row) => <View key={row.label} className="mb-lg">
      <View className="flex-row flex-wrap items-baseline justify-between gap-sm">
        <Text variant="body-lg" weight="semibold" className="max-w-full shrink">{row.label}</Text>
        <Text variant="body-lg" weight="semibold" className="max-w-full shrink">{row.count ? model.formatValue(row.average) : "—"}</Text>
      </View>
      <View className="mb-xs mt-sm h-sm overflow-hidden rounded-pill bg-surface-muted">
        <View className="h-sm rounded-pill bg-primary" style={{ width: `${row.fraction * 100}%` }} />
      </View>
      <Text variant="caption" tone="muted" className="mt-xs">{row.count} {row.count === 1 ? "measurement" : "measurements"}</Text>
    </View>)}
    <Text variant="small" tone="muted">Averages share the same scale. Readings without a known context are included in the overall summary only.</Text>
  </SectionCard>;
}

export function RecordingActivity({ model }: { model: TrendsView }) {
  return <SectionCard title="Your Recording Activity" titleStyle={sectionTitleStyle}>
    <Text variant="page-title" weight="semibold">{model.summary.recordedDays} of {model.summary.days} days recorded</Text>
    <Text variant="body-lg" tone="muted" className="mt-md">Your glucose measurements were recorded on {model.summary.recordedDays} {model.summary.recordedDays === 1 ? "day" : "days"} during this period.</Text>
    <Text variant="small" tone="muted" className="mt-lg">{model.summary.measurementsPerDay === null ? "—" : model.summary.measurementsPerDay.toFixed(1)} measurements per day on average.</Text>
  </SectionCard>;
}

const sectionTitleStyle = {
  fontSize: typography.title.size,
  lineHeight: typography.title.lineHeight,
  fontWeight: fontWeights.semibold
};
