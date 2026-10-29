import { useTranslation } from "react-i18next";
import { TrendsInfo } from "./TrendsInfo";
import { CheckCircleIcon, CircleIcon, InfoIcon } from "phosphor-react-native";
import { colors, fontWeights, sizing, typography } from "../../../constants/tokens";
import { TrendsContextComparison } from "./TrendsContextComparison";
import { Pressable, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { SectionCard } from "../../../components/SectionCard";
import type { TrendsView } from "../hooks/useTrends";

export function TrendsStatistics({ model }: { model: TrendsView }) {
  const { t } = useTranslation(["trends"]);
  return <View className="mb-lg flex-row flex-wrap gap-md">
    {([
      { labelKey: "trends:statistics.lowestLabel", accessibilityKey: "trends:statistics.lowestValueLabel", value: model.summary.minimum },
      { labelKey: "trends:statistics.highestLabel", accessibilityKey: "trends:statistics.highestValueLabel", value: model.summary.maximum }
    ] as const).map(({ labelKey, accessibilityKey, value }) => <View key={labelKey} className="flex-1 rounded-md border border-border bg-surface p-lg">
      <Text variant="body" tone="muted">{t(labelKey)}</Text>
      <Text accessibilityLabel={t(accessibilityKey, { value: model.formatValue(value) })} variant="page-title" className="mt-md">{model.formatNumber(value)}</Text>
      <Text variant="body-lg" tone="muted" className="mt-xs">{model.unit}</Text>
    </View>)}
  </View>;
}

export function TrendsContexts({ model }: { model: TrendsView }) {
  const { t } = useTranslation(["trends"]);
  return <View className="mb-lg rounded-dialog border border-border bg-surface p-xl">
    <View className="mb-sm flex-row items-center justify-between gap-md">
      <Text accessibilityRole="header" variant="title" weight="semibold" className="min-w-0 flex-1">{t("trends:contexts.title")}</Text>
      <TrendsInfo iconOnly heading label={t("trends:contexts.title")} accessibilityLabel={t("trends:contexts.infoLabel")} explanation={model.contextAveragesExplanation} />
    </View>
    <Text variant="body-lg" tone="muted" className="mb-lg">{t("trends:contexts.description")}</Text>
    <Pressable accessibilityRole="switch" accessibilityLabel={t("trends:contexts.compareLabel")} accessibilityState={{ checked: model.contextComparisonEnabled }} onPress={() => model.setContextComparisonEnabled(!model.contextComparisonEnabled)} className="min-h-touch-compact flex-row items-center justify-between gap-md border-b border-border pb-lg">
      <Text variant="body-lg" className="flex-1">{t("trends:contexts.compareButton")}</Text>
      {model.contextComparisonEnabled ? <CheckCircleIcon size={sizing["icon-md"]} color={colors.text} weight="fill" /> : <CircleIcon size={sizing["icon-md"]} color={colors.textMuted} />}
    </Pressable>
    {model.contextComparisonEnabled ? model.contextComparisons.length
      ? model.contextComparisons.map((row) => <TrendsContextComparison key={`${row.key}-${model.dateLabel}`} row={row} model={model} />)
      : <Text variant="body" tone="muted">{t("trends:contexts.emptyComparisonMessage")}</Text> : <>
    {model.summary.contexts.length ? model.summary.contexts.map((row) => <View key={row.label} testID="trends-context-row" className="flex-row flex-wrap items-baseline justify-between gap-sm border-b border-border py-md">
      <Text variant="body-lg" weight="semibold" className="grow">{row.label}</Text>
      <Text variant="body-lg" weight="semibold">{model.formatValue(row.average)}</Text>
      <Text variant="small" tone="muted">{t("trends:contexts.readings", { count: row.count })}</Text>
    </View>) : <Text variant="body" tone="muted">{t("trends:contexts.emptyMessage")}</Text>}
    </>}
    {model.contextComparisonEnabled && model.contextComparisonSummary ? <View testID="context-comparison-summary" className="mt-md flex-row items-start gap-md">
      <InfoIcon size={sizing["icon-sm"]} color={colors.textMuted} />
      <Text variant="small" tone="muted" className="min-w-0 flex-1">{model.contextComparisonSummary.explanation}</Text>
    </View> : null}
  </View>;

}

export function RecordingActivity({ model }: { model: TrendsView }) {
  const { t } = useTranslation(["trends"]);
  return <SectionCard title={t("trends:activity.title")} titleStyle={sectionTitleStyle}>
    <Text variant="page-title" weight="semibold">{t("trends:activity.recordedDays", { recordedDays: model.summary.recordedDays, count: model.summary.days })}</Text>
    <Text variant="body-lg" tone="muted" className="mt-md">{t("trends:activity.description", { count: model.summary.recordedDays })}</Text>
    <Text variant="small" tone="muted" className="mt-lg">{t("trends:activity.dailyAverage", { value: model.summary.measurementsPerDay === null ? "—" : model.summary.measurementsPerDay.toFixed(1) })}</Text>
  </SectionCard>;
}

const sectionTitleStyle = {
  fontSize: typography.title.size,
  lineHeight: typography.title.lineHeight,
  fontWeight: fontWeights.semibold
};
