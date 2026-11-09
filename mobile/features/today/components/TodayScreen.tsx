import { useTranslation } from "react-i18next";
import { isToday } from "../../../utils/date";
import { formatNumber } from "../../../src/i18n/format";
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
  const { t } = useTranslation(["today"]);
  const greeting = useTodayGreeting();
  const { latestMeasurement, measurements, preferredUnit, target, isRemote, historyLoading, historyError, refreshHistory } = useGlucose();
  const router = useGlucoseNavigation();
  const {
    getGlucoseStatus,
    getReadingsInRange
  } = useGlucoseView();
  const glucoseStatus = latestMeasurement ? getGlucoseStatus(latestMeasurement, target) : null;
  const statusColor = glucoseStatus === "In range" ? colors.accent : colors.danger;
  const [isDashboardMenuOpen, setIsDashboardMenuOpen] = useState(false);

  const todayMeasurements = useMemo(
    () =>
      measurements.filter(
        (measurement) => isToday(measurement.measuredAt)
      ),
    [measurements]
  );

  const readingsInRange = getReadingsInRange(todayMeasurements, target);
  const timeInRange = readingsInRange === null ? null : Math.round(readingsInRange * 100);

  const recentLog = todayMeasurements.length > 0 ? todayMeasurements : measurements;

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

      <Grid cols={{ base: 2, md: 3 }} gap="md" className="mb-md">
        <DashboardMetricTile
          accentColor={colors.accent}
          caption={isRemote ? t("today:metrics.loadedCaption") : t("today:metrics.rangeGoalCaption")}
          label={isRemote ? t("today:metrics.readingsLabel") : t("today:metrics.timeInRangeLabel")}
          progress={readingsInRange ?? 0}
          value={timeInRange === null ? "—" : formatNumber(timeInRange / 100, { style: "percent", maximumFractionDigits: 0 })}
        />
        <DashboardMetricTile
          accentColor={colors.primary}
          caption={t("today:metrics.stepsGoalCaption", { goal: formatNumber(8000) })}
          label={t("today:metrics.stepsLabel")}
          progress={0.68}
          value={formatNumber(6842)}
          tone="mock"
        />
        <DashboardMetricTile
          accentColor={colors.purple}
          caption={t("today:metrics.insulinCaption")}
          label={t("today:metrics.insulinLabel")}
          progress={0.52}
          unit="U"
          value={formatNumber(1.2, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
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
