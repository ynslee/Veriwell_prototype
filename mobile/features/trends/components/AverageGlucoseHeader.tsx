import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { TrendsInfo } from "./TrendsInfo";
import { Text } from "../../../components/ui/Text";
import type { TrendsView } from "../hooks/useTrends";

export function AverageGlucoseHeader({ model }: { model: TrendsView }) {
  const { t } = useTranslation(["trends"]);
  const { comparison, summary } = model;
  return <View className="mb-xl">
    <Text accessibilityRole="header" variant="title" weight="bold">{t("trends:average.title")}</Text>
    <View accessibilityLabel={t("trends:average.valueLabel", { value: model.formatValue(summary.average) })} className="mt-md flex-row flex-wrap items-baseline gap-sm">
      <Text variant="reading" weight="bold" className="tracking-tight">{model.formatNumber(summary.average)}</Text>
      <Text variant="headline" weight="regular" tone="muted">{model.unit}</Text>
    </View>
    <Text variant="body-lg" tone="muted" className="mt-sm">{model.currentPeriodSummary}</Text>
    {comparison.previous.count > 0 ? <Text variant="body-lg" className="mt-lg">{model.previousPeriodSummary}</Text>
      : <Text variant="small" tone="muted" className="mt-md">{t("trends:average.emptyPreviousMessage")}</Text>}
    {comparison.level >= 2 && !comparison.concentrated ? <Text variant={comparison.level === 3 ? "section-title" : "body"} weight={comparison.level === 3 ? "semibold" : "regular"} className="mt-md">
      {model.comparisonText}
    </Text> : null}
    {model.comparisonInfo ? <View testID="average-comparison-callout" className="mt-md">
      <TrendsInfo key={`${model.dateLabel}-${model.comparisonInfo.explanation}`} label={model.comparisonInfo.label} accessibilityLabel={t("trends:average.comparisonLabel")} explanation={model.comparisonInfo.explanation} />
    </View> : null}
    <Text variant="caption" tone="muted" className="mt-lg">{t(model.isDemo ? "trends:average.demoCaption" : "trends:average.recordedCaption")}</Text>
  </View>;
}
