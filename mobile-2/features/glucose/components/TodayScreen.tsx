import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { EmptyState } from "../../../components/EmptyState";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { colors, radii, spacing } from "../../../constants/theme";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";
import type { GlucoseMeasurement } from "../types";

const chartWidth = 156;
const chartHeight = 104;
const chartPadding = 12;
const dashboardMenuItems = ["Glucose", "Meal", "Medication", "Fasting", "Activity"];

export function TodayScreen() {
  const { latestMeasurement, measurements, preferredUnit, target } = useGlucose();
  const router = useGlucoseNavigation();
  const {
    convertGlucose,
    formatDayLabel,
    formatGlucose,
    formatGlucoseTarget,
    formatMeasurementValue,
    formatTime,
    getGlucoseStatus,
    getGlucoseTarget,
    getReadingsInRange,
    glucoseContextLabels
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
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <View style={styles.dashboardMenuWrap}>
            <Pressable
              accessibilityLabel="Open health area menu"
              accessibilityRole="button"
              accessibilityState={{ expanded: isDashboardMenuOpen }}
              onPress={() => setIsDashboardMenuOpen((isOpen) => !isOpen)}
              style={({ pressed }) => [
                styles.dashboardMenuButton,
                pressed && styles.cardPressed
              ]}
            >
              <View style={styles.menuIcon}>
                <View style={styles.menuIconLine} />
                <View style={styles.menuIconLine} />
                <View style={styles.menuIconLine} />
              </View>
              <Text style={styles.dashboardMenuButtonText}>Health areas</Text>
              <Text style={styles.dashboardMenuChevron}>
                {isDashboardMenuOpen ? "^" : "v"}
              </Text>
            </Pressable>

            {isDashboardMenuOpen ? (
              <View style={styles.dashboardMenu}>
                {dashboardMenuItems.map((item) => (
                  <Pressable
                    accessibilityRole="menuitem"
                    key={item}
                    onPress={() => selectDashboardMenuItem(item)}
                    style={({ pressed }) => [
                      styles.dashboardMenuItem,
                      item !== "Medication" && styles.misleadingControl,
                      pressed && styles.cardPressed
                    ]}
                  >
                    <Text style={styles.dashboardMenuItemText}>{item}</Text>
                    {item === "Medication" ? (
                      <Text style={styles.dashboardMenuItemArrow}>{">"}</Text>
                    ) : null}
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
          <Text style={styles.greeting}>Good morning, Alex</Text>
          <Text style={styles.subtitle}>Here is your summary for today.</Text>
        </View>

        <Pressable
          accessibilityLabel="Notifications"
          accessibilityRole="button"
          style={styles.notificationButton}
        >
          <View style={styles.bellDome} />
          <View style={styles.bellBody} />
          <View style={styles.bellDot} />
          <View style={styles.notificationDot} />
        </Pressable>
      </View>

      <View style={styles.glucoseCard}>
        {latestMeasurement ? (
          <>
            <View style={styles.glucoseTopRow}>
              <Text style={styles.cardTitle}>Glucose</Text>
              <Text style={styles.cardTime}>
                {formatTime(latestMeasurement.measuredAt)}
              </Text>
            </View>

            <View style={styles.glucoseContent}>
              <View style={styles.glucoseValueBlock}>
                <View style={styles.valueRow}>
                  <Text style={styles.glucoseValue}>
                    {formatMeasurementValue(latestMeasurement, preferredUnit)}
                  </Text>
                  <Text style={styles.glucoseUnit}>{preferredUnit}</Text>
                </View>

                <View style={styles.contextRow}>
                  <View style={[styles.contextDot, { backgroundColor: statusColor }]} />
                  <Text style={[styles.contextText, { color: statusColor }]}>
                    {glucoseStatus}
                  </Text>
                </View>

                <Text style={styles.detailText}>Target: {formatGlucoseTarget(preferredUnit, target)}</Text>
              </View>

              <Pressable
                accessibilityLabel="View glucose history"
                accessibilityRole="button"
                onPress={() => router.push("/history")}
                style={styles.chartArea}
              >
                <View style={styles.arrowCircle}>
                  <Text style={styles.arrowText}>{">"}</Text>
                </View>
                <Sparkline measurements={measurements} />
              </Pressable>
            </View>
          </>
        ) : (
          <EmptyState
            title="No measurements yet."
            action={
              <PrimaryButton
                accessibilityLabel="Add your first glucose measurement"
                label="Add glucose"
                onPress={() => router.push("/glucose/add")}
                variant="secondary"
              />
            }
          />
        )}
      </View>

      <View style={styles.metricGrid}>
        <MetricTile
          accentColor={colors.accent}
          caption="Goal: >70%"
          label="Time in Range"
          progress={0.78}
          value="78%"
          tone="mock"
        />
        <MetricTile
          accentColor={colors.primary}
          caption="Goal: 8,000"
          label="Steps"
          progress={0.68}
          value="6,842"
          tone="mock"
        />
          <MetricTile
          accentColor={colors.purple}
          caption="On Board"
          label="Active Insulin"
          progress={0.52}
          unit="U"
          value="1.2"
          tone="mock"
        />
      </View>

      <Pressable
        accessibilityLabel="View lunch reminder"
        accessibilityRole="button"
        onPress={() => router.push("/coach")}
        style={({ pressed }) => [
          styles.nextCard,
          styles.mockedSurface,
          pressed && styles.cardPressed
        ]}
      >
        <View style={styles.clockIcon}>
          <View style={styles.clockHandVertical} />
          <View style={styles.clockHandHorizontal} />
        </View>
        <View style={styles.nextCopy}>
          <Text style={styles.nextTitle}>Next up</Text>
          <Text style={styles.nextText}>Lunch reminder</Text>
        </View>
        <Text style={styles.nextTiming}>in 45 min</Text>
        <Text style={styles.rowArrow}>{">"}</Text>
      </Pressable>

      <View style={[styles.summaryCard, styles.placeholderSurface]}>
        <View style={styles.summaryTextBlock}>
          <Text style={styles.summaryTitle}>AI Insight</Text>
          <Text style={styles.summaryText}>
            Your glucose tends to rise after high-carb lunches. A 10-15 min walk
            after eating may help.
          </Text>
          <Pressable
            accessibilityLabel="Open coach"
            accessibilityRole="button"
            onPress={() => router.push("/coach")}
            style={styles.summaryButton}
          >
            <Text style={styles.summaryButtonText}>View in Coach</Text>
            <Text style={styles.summaryButtonArrow}>{">"}</Text>
          </Pressable>
        </View>
        <View style={styles.summaryOrb}>
          <View style={styles.summarySparkOne} />
          <View style={styles.summarySparkTwo} />
          <View style={styles.summaryCore} />
        </View>
      </View>

      <View style={styles.logHeader}>
        <Text style={styles.logTitle}>Today log</Text>
        <Pressable
          accessibilityLabel="See all glucose history"
          accessibilityRole="button"
          onPress={() => router.push("/history")}
        >
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      </View>

      <View style={styles.logCard}>
        <MealLogRow />
        {recentLog.slice(0, 2).map((measurement) => (
          <LogRow key={measurement.id} measurement={measurement} />
        ))}
      </View>
    </ScreenContainer>
  );
}

function Sparkline({ measurements }: { measurements: GlucoseMeasurement[] }) {
  const { preferredUnit, target: savedTarget } = useGlucose();
  const {
    convertGlucose,
    formatGlucose,
    formatGlucoseTarget,
    formatTime,
    getGlucoseStatus,
    getGlucoseTarget
  } = useGlucoseView();
  const recent = measurements.slice(0, 6).reverse();
  const values = recent.map((measurement) => convertGlucose(measurement.value, measurement.unit, preferredUnit));
  const target = getGlucoseTarget(preferredUnit, savedTarget);
  const minimum = Math.min(target.low, ...values);
  const maximum = Math.max(target.high, ...values);
  const yFor = (value: number) => chartPadding + (1 - (value - minimum) / (maximum - minimum)) * (chartHeight - chartPadding * 2);
  const firstTime = recent.length ? new Date(recent[0].measuredAt).getTime() : 0;
  const lastTime = recent.length ? new Date(recent[recent.length - 1].measuredAt).getTime() : 0;
  const points = recent.map((measurement, index) => ({
    x: firstTime === lastTime ? chartWidth / 2 : ((new Date(measurement.measuredAt).getTime() - firstTime) / (lastTime - firstTime)) * chartWidth,
    y: yFor(values[index]),
    color: getGlucoseStatus(measurement, savedTarget) === "In range" ? colors.accent : colors.danger
  }));

  return (
    <View accessible accessibilityLabel={`Recent glucose readings in ${preferredUnit}. Target ${formatGlucoseTarget(preferredUnit, savedTarget)}.`} style={styles.sparkline}>
      <View style={styles.chartGridLineFirst} />
      <View style={styles.chartGridLineSecond} />
      <View style={styles.chartGridLineThird} />
      <View style={[styles.guideLine, { top: yFor(target.high) }]} />
      <View style={[styles.guideLine, { top: yFor(target.low) }]} />
      <Text style={[styles.rangeLabel, styles.rangeLabelHigh, { top: yFor(target.high) - 8 }]}>{formatGlucose(target.high, preferredUnit)}</Text>
      <Text style={[styles.rangeLabel, styles.rangeLabelLow, { top: yFor(target.low) - 8 }]}>{formatGlucose(target.low, preferredUnit)}</Text>

      {points.slice(0, -1).map((point, index) => {
        const nextPoint = points[index + 1];
        const length = Math.hypot(nextPoint.x - point.x, nextPoint.y - point.y);
        const angle =
          Math.atan2(nextPoint.y - point.y, nextPoint.x - point.x) * (180 / Math.PI);

        return (
          <View
            key={`${point.x}-${point.y}-${index}`}
            style={[
              styles.sparkSegment,
              {
                left: (point.x + nextPoint.x) / 2 - length / 2,
                top: (point.y + nextPoint.y) / 2,
                transform: [{ rotate: `${angle}deg` }],
                width: length
              }
            ]}
          />
        );
      })}

      {points.map((point, index) => (
        <View
          key={`${point.x}-${point.y}-dot-${index}`}
          style={[
            styles.sparkDot,
            {
              left: point.x - 6,
              top: point.y - 6,
              backgroundColor: point.color
            }
          ]}
        />
      ))}

      <View style={styles.chartLabels}>
        <Text style={styles.chartLabel}>{recent.length ? formatTime(recent[0].measuredAt) : ""}</Text>
        <Text style={styles.chartLabel}>{recent.length > 1 ? formatTime(recent[recent.length - 1].measuredAt) : ""}</Text>
      </View>
    </View>
  );
}

function MetricTile({
  accentColor,
  caption,
  label,
  progress,
  unit,
  value,
  tone
}: {
  accentColor: string;
  caption: string;
  label: string;
  progress: number;
  unit?: string;
  value: string;
  tone?: "mock";
}) {
  return (
    <View style={[styles.metricTile, tone === "mock" && styles.mockedSurface]}>
      <Text style={styles.metricLabel}>{label}</Text>
      <View style={styles.metricValueRow}>
        <Text style={styles.metricValue}>{value}</Text>
        {unit ? <Text style={styles.metricUnit}>{unit}</Text> : null}
      </View>
      <Text style={styles.metricCaption}>{caption}</Text>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {
              backgroundColor: accentColor,
              width: `${Math.round(progress * 100)}%`
            }
          ]}
        />
      </View>
    </View>
  );
}

function LogRow({
  measurement
}: {
  measurement: GlucoseMeasurement;
}) {
  const { preferredUnit } = useGlucose();
  const router = useGlucoseNavigation();
  const { formatMeasurementValue, formatTime, glucoseContextLabels } = useGlucoseView();
  return (
    <Pressable
      accessibilityLabel={`Glucose measurement ${formatMeasurementValue(
        measurement, preferredUnit
      )} ${preferredUnit}`}
      accessibilityRole="button"
      onPress={() => router.push("/history")}
      style={styles.logRow}
    >
      <View style={styles.logIcon}>
        <View style={styles.logDrop} />
      </View>
      <View style={styles.logDetails}>
        <Text style={styles.logName}>
          {formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}
        </Text>
        <Text style={styles.logMeta}>
          {formatTime(measurement.measuredAt)} - {glucoseContextLabels[measurement.context]}
        </Text>
      </View>
      <Text style={styles.rowArrow}>{">"}</Text>
    </Pressable>
  );
}

function MealLogRow() {
  const router = useGlucoseNavigation();
  return (
    <Pressable
      accessibilityLabel="Breakfast, 7:15 AM, 45 grams carbs"
      accessibilityRole="button"
      onPress={() => router.push("/history")}
      style={[styles.logRow, styles.mockedSurface]}
    >
      <View style={styles.mealThumb}>
        <View style={styles.plate}>
          <View style={styles.leafOne} />
          <View style={styles.leafTwo} />
          <View style={styles.tomatoOne} />
          <View style={styles.tomatoTwo} />
          <View style={styles.grain} />
        </View>
      </View>
      <View style={styles.logDetails}>
        <Text style={styles.logName}>Breakfast</Text>
        <Text style={styles.logMeta}>7:15 AM - 45g carbs</Text>
      </View>
      <Text style={styles.rowArrow}>{">"}</Text>
    </Pressable>
  );
}

const cardShadow = {
  elevation: 3,
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.07,
  shadowRadius: 16
};

const styles = StyleSheet.create({
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.lg,
    paddingTop: spacing.xs,
    zIndex: 10
  },
  headerCopy: {
    flex: 1,
    paddingRight: spacing.md
  },
  dashboardMenuWrap: {
    alignSelf: "flex-start",
    marginBottom: spacing.md,
    position: "relative",
    zIndex: 20
  },
  dashboardMenuButton: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 36,
    paddingHorizontal: spacing.md
  },
  menuIcon: {
    gap: 3,
    justifyContent: "center",
    width: 16
  },
  menuIconLine: {
    backgroundColor: colors.primary,
    borderRadius: 1,
    height: 2,
    width: 16
  },
  dashboardMenuButtonText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800"
  },
  dashboardMenuChevron: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: "900"
  },
  dashboardMenu: {
    ...cardShadow,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    left: 0,
    minWidth: 196,
    overflow: "hidden",
    position: "absolute",
    top: 44,
    zIndex: 30
  },
  dashboardMenuItem: {
    alignItems: "center",
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 44,
    paddingHorizontal: spacing.lg
  },
  dashboardMenuItemText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800"
  },
  dashboardMenuItemArrow: {
    color: colors.disabled,
    fontSize: 18,
    fontWeight: "800"
  },
  misleadingControl: {
    opacity: 0.52
  },
  greeting: {
    color: colors.text,
    fontSize: 27,
    fontWeight: "900",
    letterSpacing: 0,
    marginBottom: spacing.sm
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 16,
    fontWeight: "700"
  },
  notificationButton: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    position: "relative",
    width: 44,
    opacity: 0.52
  },
  bellDome: {
    borderColor: colors.textMuted,
    borderRadius: 8,
    borderTopWidth: 2,
    height: 12,
    width: 15
  },
  bellBody: {
    borderBottomColor: colors.textMuted,
    borderBottomWidth: 2,
    borderLeftColor: colors.textMuted,
    borderLeftWidth: 2,
    borderRightColor: colors.textMuted,
    borderRightWidth: 2,
    height: 13,
    marginTop: -2,
    width: 18
  },
  bellDot: {
    backgroundColor: colors.textMuted,
    borderRadius: 2,
    height: 4,
    marginTop: 1,
    width: 4
  },
  notificationDot: {
    backgroundColor: colors.danger,
    borderColor: colors.background,
    borderRadius: 7,
    borderWidth: 2,
    height: 13,
    position: "absolute",
    right: 8,
    top: 7,
    width: 13
  },
  glucoseCard: {
    ...cardShadow,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.lg,
    padding: spacing.lg
  },
  glucoseTopRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.lg
  },
  cardTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800"
  },
  cardTime: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: "700"
  },
  glucoseContent: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    justifyContent: "space-between"
  },
  glucoseValueBlock: {
    flex: 1,
    minWidth: 96
  },
  valueRow: {
    alignItems: "baseline",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.lg
  },
  glucoseValue: {
    color: colors.text,
    fontSize: 44,
    fontWeight: "900",
    letterSpacing: 0,
    lineHeight: 48
  },
  glucoseUnit: {
    color: colors.textMuted,
    fontSize: 16,
    fontWeight: "700"
  },
  contextRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.sm
  },
  contextDot: {
    backgroundColor: colors.accent,
    borderRadius: 5,
    height: 10,
    width: 10
  },
  contextText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800"
  },
  detailText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: "700"
  },
  chartArea: {
    minHeight: 128,
    minWidth: 166,
    position: "relative"
  },
  arrowCircle: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    left: -42,
    position: "absolute",
    top: 30,
    width: 36,
    zIndex: 2
  },
  arrowText: {
    color: colors.textMuted,
    fontSize: 22,
    fontWeight: "700",
    lineHeight: 24
  },
  sparkline: {
    height: 128,
    marginLeft: spacing.xs,
    position: "relative",
    width: chartWidth + 18
  },
  chartGridLineFirst: {
    backgroundColor: colors.border,
    height: chartHeight,
    left: 39,
    opacity: 0.5,
    position: "absolute",
    top: 12,
    width: 1
  },
  chartGridLineSecond: {
    backgroundColor: colors.border,
    height: chartHeight,
    left: 78,
    opacity: 0.5,
    position: "absolute",
    top: 12,
    width: 1
  },
  chartGridLineThird: {
    backgroundColor: colors.border,
    height: chartHeight,
    left: 117,
    opacity: 0.5,
    position: "absolute",
    top: 12,
    width: 1
  },
  guideLine: {
    borderColor: colors.accent,
    borderStyle: "dashed",
    borderTopWidth: 1,
    left: 0,
    position: "absolute",
    width: chartWidth
  },
  guideLineTop: {
    top: chartPadding
  },
  guideLineBottom: {
    top: chartHeight - chartPadding
  },
  rangeLabel: {
    fontSize: 11,
    fontWeight: "800",
    position: "absolute",
    right: 0
  },
  rangeLabelHigh: {
    color: colors.danger,
    top: 4
  },
  rangeLabelLow: {
    color: colors.accent,
    top: chartHeight - 20
  },
  sparkSegment: {
    backgroundColor: colors.accent,
    borderRadius: 2,
    height: 3,
    position: "absolute"
  },
  sparkDot: {
    backgroundColor: colors.accent,
    borderColor: colors.surface,
    borderRadius: 6,
    borderWidth: 2,
    height: 12,
    position: "absolute",
    width: 12
  },
  chartLabels: {
    bottom: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    left: 0,
    position: "absolute",
    width: chartWidth
  },
  chartLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "700"
  },
  metricGrid: {
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md
  },
  metricTile: {
    ...cardShadow,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    minHeight: 112,
    padding: spacing.md
  },
  mockedSurface: {
    backgroundColor: colors.mockSurface,
    borderColor: colors.mockBorder,
    opacity: 0.72
  },
  metricLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
    marginBottom: spacing.sm
  },
  metricValueRow: {
    alignItems: "baseline",
    flexDirection: "row",
    gap: spacing.xs,
    minHeight: 32
  },
  metricValue: {
    color: colors.text,
    fontSize: 27,
    fontWeight: "900",
    letterSpacing: 0
  },
  metricUnit: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "900"
  },
  metricCaption: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: spacing.lg
  },
  progressTrack: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: 4,
    height: 6,
    overflow: "hidden"
  },
  progressFill: {
    borderRadius: 4,
    height: 6
  },
  nextCard: {
    ...cardShadow,
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md,
    minHeight: 70,
    padding: spacing.md
  },
  cardPressed: {
    backgroundColor: colors.surfaceMuted
  },
  clockIcon: {
    alignItems: "center",
    borderColor: colors.textMuted,
    borderRadius: 14,
    borderWidth: 2,
    height: 28,
    justifyContent: "center",
    position: "relative",
    width: 28
  },
  clockHandVertical: {
    backgroundColor: colors.textMuted,
    borderRadius: 2,
    height: 8,
    left: 12,
    position: "absolute",
    top: 5,
    width: 2
  },
  clockHandHorizontal: {
    backgroundColor: colors.textMuted,
    borderRadius: 2,
    height: 2,
    left: 12,
    position: "absolute",
    top: 12,
    width: 7
  },
  nextCopy: {
    flex: 1
  },
  nextTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: spacing.xs
  },
  nextText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "600"
  },
  nextTiming: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "700"
  },
  rowArrow: {
    color: colors.disabled,
    fontSize: 24,
    fontWeight: "700"
  },
  summaryCard: {
    ...cardShadow,
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.xl,
    padding: spacing.lg
  },
  placeholderSurface: {
    backgroundColor: colors.placeholderSurface,
    borderColor: colors.placeholderBorder,
    opacity: 0.72
  },
  summaryTextBlock: {
    flex: 1
  },
  summaryTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "900",
    marginBottom: spacing.md
  },
  summaryText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 24,
    marginBottom: spacing.md
  },
  summaryButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 38,
    paddingHorizontal: spacing.md
  },
  summaryButtonText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "800"
  },
  summaryButtonArrow: {
    color: colors.primary,
    fontSize: 18,
    fontWeight: "800"
  },
  summaryOrb: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 30,
    height: 60,
    justifyContent: "center",
    position: "relative",
    width: 60
  },
  summaryCore: {
    backgroundColor: colors.purple,
    borderRadius: 18,
    height: 36,
    opacity: 0.72,
    width: 36
  },
  summarySparkOne: {
    backgroundColor: colors.orange,
    borderRadius: 3,
    height: 6,
    position: "absolute",
    right: 8,
    top: 14,
    width: 6
  },
  summarySparkTwo: {
    backgroundColor: colors.orange,
    borderRadius: 2,
    bottom: 14,
    height: 4,
    left: 11,
    position: "absolute",
    width: 4
  },
  logHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.md,
    paddingHorizontal: spacing.sm
  },
  logTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "900"
  },
  seeAll: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: "900"
  },
  logCard: {
    ...cardShadow,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden"
  },
  logRow: {
    alignItems: "center",
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 82,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md
  },
  logIcon: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    height: 52,
    justifyContent: "center",
    width: 52
  },
  logDrop: {
    backgroundColor: colors.danger,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderTopLeftRadius: 10,
    height: 20,
    transform: [{ rotate: "45deg" }],
    width: 20
  },
  logDetails: {
    flex: 1,
    gap: spacing.xs
  },
  logName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900"
  },
  logMeta: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "600"
  },
  mealThumb: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    height: 52,
    justifyContent: "center",
    overflow: "hidden",
    width: 52
  },
  plate: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 2,
    height: 36,
    justifyContent: "center",
    position: "relative",
    width: 36
  },
  leafOne: {
    backgroundColor: colors.accent,
    borderRadius: 7,
    height: 14,
    left: 8,
    position: "absolute",
    top: 9,
    transform: [{ rotate: "-30deg" }],
    width: 8
  },
  leafTwo: {
    backgroundColor: colors.accent,
    borderRadius: 7,
    height: 13,
    position: "absolute",
    right: 9,
    top: 10,
    transform: [{ rotate: "28deg" }],
    width: 8
  },
  tomatoOne: {
    backgroundColor: colors.danger,
    borderRadius: 4,
    bottom: 9,
    height: 8,
    left: 12,
    position: "absolute",
    width: 8
  },
  tomatoTwo: {
    backgroundColor: colors.orange,
    borderRadius: 4,
    height: 7,
    position: "absolute",
    right: 10,
    top: 8,
    width: 7
  },
  grain: {
    backgroundColor: colors.orange,
    borderRadius: 6,
    bottom: 8,
    height: 7,
    position: "absolute",
    right: 13,
    width: 12
  }
});
