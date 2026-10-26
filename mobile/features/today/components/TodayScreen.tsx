import { useMemo, useState } from "react";

import { ScreenContainer } from "../../../components/ScreenContainer";
import { Grid } from "../../../components/ui/Layout";
import { colors } from "../../../constants/theme";
import { GlucoseSummaryCard } from "../../glucose/components/GlucoseSummaryCard";
import { useGlucose } from "../../glucose/hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../../glucose/hooks/useGlucoseView";
import { useTodayGreeting } from "../hooks/useTodayGreeting";
import { DashboardMetricTile } from "./DashboardMetricTile";
import { TodayHeader } from "./TodayHeader";
import { TodayInsightCard } from "./TodayInsightCard";
import { TodayLogSection } from "./TodayLogSection";
import { TodayNextUpCard } from "./TodayNextUpCard";

export function TodayScreen() {
  const greeting = useTodayGreeting();
  const { latestMeasurement, measurements, preferredUnit, target, isRemote, historyLoading, historyError, refreshHistory } = useGlucose();
  const router = useGlucoseNavigation();
  const {
    formatDayLabel,
    getGlucoseStatus,
    getReadingsInRange
  } = useGlucoseView();
  const glucoseStatus = latestMeasurement ? getGlucoseStatus(latestMeasurement, target) : null;
  const statusColor = glucoseStatus === "In range" ? colors.accent : colors.danger;
  const [isDashboardMenuOpen, setIsDashboardMenuOpen] = useState(false);

  const todayMeasurements = useMemo(
    () =>
      measurements.filter(
        (measurement) => formatDayLabel(measurement.measuredAt) === "Today"
      ),
    [measurements, formatDayLabel]
  );

  const readingsInRange = getReadingsInRange(todayMeasurements, target);
  const timeInRange = readingsInRange === null ? null : Math.round(readingsInRange * 100);

  const recentLog = todayMeasurements.length > 0 ? todayMeasurements : measurements;

  const selectDashboardMenuItem = (item: string) => {
    setIsDashboardMenuOpen(false);

    if (item === "Medication") {
      router.push("/medications");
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

      <Grid cols={{ base: 2, md: 3 }} gap="md" className="mb-md">
        <DashboardMetricTile
          accentColor={colors.accent}
          caption={isRemote ? "Loaded readings today" : "Goal: >70%"}
          label={isRemote ? "Readings in range" : "Time in Range"}
          progress={readingsInRange ?? 0}
          value={timeInRange === null ? "—" : `${timeInRange}%`}
        />
        <DashboardMetricTile
          accentColor={colors.primary}
          caption="Goal: 8,000"
          label="Steps"
          progress={0.68}
          value="6,842"
          tone="mock"
        />
        <DashboardMetricTile
          accentColor={colors.purple}
          caption="On Board"
          label="Active Insulin"
          progress={0.52}
          unit="U"
          value="1.2"
          tone="mock"
        />
      </Grid>

      <TodayNextUpCard onPress={() => router.push("/coach")} />

      <TodayInsightCard onPress={() => router.push("/coach")} />

      <TodayLogSection
        measurements={recentLog}
        onOpenHistory={() => router.push("/history")}
      />
    </ScreenContainer>
  );
}
