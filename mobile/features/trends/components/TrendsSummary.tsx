import { TrendsInfo } from "./TrendsInfo";
import { CheckCircleIcon, CircleIcon, InfoIcon } from "phosphor-react-native";
import { colors, fontWeights, sizing, typography } from "../../../constants/tokens";
import { TrendsContextComparison } from "./TrendsContextComparison";
import { Pressable, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { SectionCard } from "../../../components/SectionCard";
import type { TrendsView } from "../hooks/useTrends";

export function TrendsStatistics({ model }: { model: TrendsView }) {
  return <View className="mb-lg flex-row flex-wrap gap-md">
    {[
      { label: "Lowest recorded", accessibilityLabel: "Lowest", value: model.summary.minimum },
      { label: "Highest recorded", accessibilityLabel: "Highest", value: model.summary.maximum }
    ].map(({ label, accessibilityLabel, value }) => <View key={label} className="flex-1 rounded-md border border-border bg-surface p-lg">
      <Text variant="body" tone="muted">{label}</Text>
      <Text accessibilityLabel={`${accessibilityLabel}: ${model.formatValue(value)}`} variant="page-title" className="mt-md">{model.formatNumber(value)}</Text>
      <Text variant="body-lg" tone="muted" className="mt-xs">{model.unit}</Text>
    </View>)}
  </View>;
}

export function TrendsContexts({ model }: { model: TrendsView }) {
  return <View className="mb-lg rounded-dialog border border-border bg-surface p-xl">
    <View className="mb-sm flex-row items-center justify-between gap-md">
      <Text accessibilityRole="header" variant="title" weight="semibold" className="min-w-0 flex-1">Glucose by Context</Text>
      <TrendsInfo iconOnly heading label="Glucose by Context" accessibilityLabel="About glucose context averages" explanation={model.contextAveragesExplanation} />
    </View>
    <Text variant="body-lg" tone="muted" className="mb-lg">Average glucose for each recorded context during the selected period.</Text>
    <Pressable accessibilityRole="switch" accessibilityLabel="Compare context averages with previous period" accessibilityState={{ checked: model.contextComparisonEnabled }} onPress={() => model.setContextComparisonEnabled(!model.contextComparisonEnabled)} className="min-h-touch-compact flex-row items-center justify-between gap-md border-b border-border pb-lg">
      <Text variant="body-lg" className="flex-1">Compare with previous period</Text>
      {model.contextComparisonEnabled ? <CheckCircleIcon size={sizing["icon-md"]} color={colors.text} weight="fill" /> : <CircleIcon size={sizing["icon-md"]} color={colors.textMuted} />}
    </Pressable>
    {model.contextComparisonEnabled ? model.contextComparisons.length
      ? model.contextComparisons.map((row) => <TrendsContextComparison key={`${row.key}-${model.dateLabel}`} row={row} model={model} />)
      : <Text variant="body" tone="muted">No readings in the primary contexts in either period.</Text> : <>
    {model.summary.contexts.length ? model.summary.contexts.map((row) => <View key={row.label} testID="trends-context-row" className="flex-row flex-wrap items-baseline justify-between gap-sm border-b border-border py-md">
      <Text variant="body-lg" weight="semibold" className="grow">{row.label}</Text>
      <Text variant="body-lg" weight="semibold">{model.formatValue(row.average)}</Text>
      <Text variant="small" tone="muted">{row.count} {row.count === 1 ? "reading" : "readings"}</Text>
    </View>) : <Text variant="body" tone="muted">No readings in the primary contexts during this period.</Text>}
    </>}
    {model.contextComparisonEnabled && model.contextComparisonSummary ? <View testID="context-comparison-summary" className="mt-md flex-row items-start gap-md">
      <InfoIcon size={sizing["icon-sm"]} color={colors.textMuted} />
      <Text variant="small" tone="muted" className="min-w-0 flex-1">{model.contextComparisonSummary.explanation}</Text>
    </View> : null}
  </View>;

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
