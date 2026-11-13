import { useTranslation } from "react-i18next";
import { useState } from "react";

import { ScreenContainer } from "../../../components/ScreenContainer";
import { colors } from "../../../constants/theme";
import { GlucoseSummaryCard } from "../../glucose/components/GlucoseSummaryCard";
import { useGlucose } from "../../glucose/hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../../glucose/hooks/useGlucoseView";
import { useTodayGreeting } from "../hooks/useTodayGreeting";
import { TodayMetrics } from "./TodayMetrics";
import { useTodayData } from "../hooks/useTodayData";
import { appConfig } from "../../../constants/appConfig";
import { TodayHeader } from "./TodayHeader";
import { TodayInsightCard } from "./TodayInsightCard";
import { TodayLogSection } from "./TodayLogSection";
import { TodayNextUpCard } from "./TodayNextUpCard";

export function TodayScreen() {
  // Keep the call-time greeting in sync with language changes as well as the clock.
  useTranslation(["today"]);
  const greeting = useTodayGreeting();
  const { latestMeasurement, measurements, preferredUnit, target, isRemote, historyLoading, historyError, refreshHistory } = useGlucose();
  const router = useGlucoseNavigation();
  const {
    getGlucoseStatus
  } = useGlucoseView();
  const glucoseStatus = latestMeasurement ? getGlucoseStatus(latestMeasurement, target) : null;
  const statusColor = glucoseStatus === "In range" ? colors.accent : colors.danger;
  const [isDashboardMenuOpen, setIsDashboardMenuOpen] = useState(false);

  const today = useTodayData(target, measurements, isRemote);

  const selectDashboardMenuItem = (item: string) => {
    setIsDashboardMenuOpen(false);

    if (item === "Medication") {
      router.push("/medications");
    }
    if (item === "Meal") {
      router.push({ pathname: "/today", params: { area: "meal" } });
    }
  };

  return (
    <ScreenContainer maxWidth="dashboard">
      <TodayHeader
        greeting={greeting}
        isDashboardMenuOpen={isDashboardMenuOpen}
        onSelectDashboardMenuItem={selectDashboardMenuItem}
        onToggleDashboardMenu={() => setIsDashboardMenuOpen((isOpen) => !isOpen)}
      />

      <GlucoseSummaryCard
        loading={historyLoading}
        error={historyError}
        onRetry={() => { void refreshHistory(); }}
        glucoseStatus={glucoseStatus}
        latestMeasurement={latestMeasurement}
        measurements={measurements}
        onAddGlucose={() => router.push("/glucose/add")}
        onViewHistory={() => router.push("/history")}
        preferredUnit={preferredUnit}
        statusColor={statusColor}
        target={target}
      />

      <TodayMetrics summary={today.data} />

      {appConfig.useMocks ? <><TodayNextUpCard onPress={() => router.push("/coach")} /><TodayInsightCard onPress={() => router.push("/coach")} /></> : null}

      <TodayLogSection
        logs={today.logs}
        loading={today.loading}
        error={!!today.error}
        onOpenHistory={() => router.push("/history")}
      />
    </ScreenContainer>
  );
}
