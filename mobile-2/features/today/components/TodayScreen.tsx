import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { ScreenContainer } from "../../../components/ScreenContainer";
import { colors, spacing } from "../../../constants/theme";
import { GlucoseSummaryCard } from "../../glucose/components/GlucoseSummaryCard";
import { useGlucose } from "../../glucose/hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../../glucose/hooks/useGlucoseView";
import { DashboardMetricTile } from "./DashboardMetricTile";
import { TodayHeader } from "./TodayHeader";
import { TodayInsightCard } from "./TodayInsightCard";
import { TodayLogSection } from "./TodayLogSection";
import { TodayNextUpCard } from "./TodayNextUpCard";

export function TodayScreen() {
  const { latestMeasurement, measurements, preferredUnit, target } = useGlucose();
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
    [measurements]
  );

  const readingsInRange = getReadingsInRange(todayMeasurements, target);

  const recentLog = todayMeasurements.length > 0 ? todayMeasurements : measurements;

  const selectDashboardMenuItem = (item: string) => {
    setIsDashboardMenuOpen(false);

    if (item === "Medication") {
      router.push("/medications");
    }
  };

  return (
    <ScreenContainer>
      <TodayHeader
        isDashboardMenuOpen={isDashboardMenuOpen}
        onSelectDashboardMenuItem={selectDashboardMenuItem}
        onToggleDashboardMenu={() => setIsDashboardMenuOpen((isOpen) => !isOpen)}
      />

      <GlucoseSummaryCard
        glucoseStatus={glucoseStatus}
        latestMeasurement={latestMeasurement}
        measurements={measurements}
        onAddGlucose={() => router.push("/glucose/add")}
        onViewHistory={() => router.push("/history")}
        preferredUnit={preferredUnit}
        statusColor={statusColor}
        target={target}
      />

      <View style={styles.metricGrid}>
        <DashboardMetricTile
          accentColor={colors.accent}
          caption="Goal: >70%"
          label="Time in Range"
          progress={0.78}
          value="78%"
          tone="mock"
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
      </View>

      <TodayNextUpCard onPress={() => router.push("/coach")} />

      <TodayInsightCard onPress={() => router.push("/coach")} />

      <TodayLogSection
        measurements={recentLog}
        onOpenHistory={() => router.push("/history")}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  metricGrid: {
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md
  },
});
