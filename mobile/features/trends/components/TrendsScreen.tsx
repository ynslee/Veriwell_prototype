import { ActivityIndicator, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { ReviewHeader } from "../../../components/ReviewHeader";
import { useGlucoseView } from "../../glucose/hooks/useGlucoseView";
import { useGlucose } from "../../glucose/hooks/GlucoseProvider";
import { useTrends } from "../hooks/useTrends";
import { TrendsDateFilter } from "./TrendsDateFilter";
import { GlucoseScatterPlot } from "./GlucoseScatterPlot";
import { RecordingActivity, TrendsContexts, TrendsStatistics } from "./TrendsSummary";

export function TrendsScreen() {
  const { t } = useTranslation(["trends"]);
  const router = useRouter();
  const { preferredUnit } = useGlucose();
  const helpers = useGlucoseView();
  const model = useTrends(preferredUnit, helpers);
  return <ScreenContainer>
    <ReviewHeader active="Trends" onSelect={(tab) => router.setParams({ view: tab === "Trends" ? "trends" : "history" })} />
    <TrendsDateFilter filters={model} />
    {!model.source.connected ? <Text variant="body" tone="muted">{t("trends:source.unavailable")}</Text>
      : model.source.loading ? <ActivityIndicator accessibilityLabel={t("trends:source.loading")} />
      : model.source.error ? <View className="gap-md">
        <Text variant="body" tone="danger" accessibilityRole="alert">{t("trends:source.loadError")}</Text>
        <PrimaryButton variant="secondary" label={t("trends:source.retry")} accessibilityLabel={t("trends:source.retry")} onPress={() => { void model.source.retry(); }} />
      </View> : <>
        {model.source.refreshing ? <ActivityIndicator accessibilityLabel={t("trends:source.refreshing")} /> : null}
        <GlucoseScatterPlot model={model} />
        <TrendsStatistics model={model} />
        <TrendsContexts model={model} />
        <RecordingActivity model={model} />
      </>}
  </ScreenContainer>;
}
