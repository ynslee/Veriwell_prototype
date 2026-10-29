import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { ReviewHeader } from "../../../components/ReviewHeader";
import { useGlucoseView } from "../../glucose/hooks/useGlucoseView";
import { useGlucose } from "../../glucose/hooks/GlucoseProvider";
import { useTrendsData } from "../hooks/useTrendsData";
import { useTrends } from "../hooks/useTrends";
import { TrendsDateFilter } from "./TrendsDateFilter";
import { GlucoseScatterPlot } from "./GlucoseScatterPlot";
import { RecordingActivity, TrendsContexts, TrendsStatistics } from "./TrendsSummary";

export function TrendsScreen() {
  useTranslation("trends");
  const router = useRouter();
  const measurements = useTrendsData();
  const { preferredUnit } = useGlucose();
  const helpers = useGlucoseView();
  const model = useTrends(measurements, preferredUnit, helpers);
  return <ScreenContainer>
    <ReviewHeader active="Trends" onSelect={(tab) => router.setParams({ view: tab === "Trends" ? "trends" : "history" })} />
    <TrendsDateFilter filters={model} />
    <GlucoseScatterPlot model={model} />
    <TrendsStatistics model={model} />
    <TrendsContexts model={model} />
    <RecordingActivity model={model} />
  </ScreenContainer>;
}
