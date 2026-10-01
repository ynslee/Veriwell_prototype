import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { EmptyState } from "../../components/EmptyState";
import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenContainer } from "../../components/ScreenContainer";
import { colors, radii, spacing } from "../../constants/theme";
import { useGlucose } from "../../features/glucose/GlucoseProvider";
import type { GlucoseMeasurement } from "../../types/glucose";
import { formatDayLabel, formatTime } from "../../utils/date";
import { glucoseContextLabels } from "../../utils/glucose";

const chartWidth = 176;
const chartHeight = 84;
const chartPadding = 10;

export default function TodayScreen() {
  const { latestMeasurement, measurements } = useGlucose();

  const todayMeasurements = useMemo(
    () =>
      measurements.filter(
        (measurement) => formatDayLabel(measurement.measuredAt) === "Today"
      ),
    [measurements]
  );

  const recentLog = todayMeasurements.length > 0 ? todayMeasurements : measurements;

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View>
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
                    {formatMeasurementValue(latestMeasurement)}
                  </Text>
                  <Text style={styles.glucoseUnit}>{latestMeasurement.unit}</Text>
                </View>

                <View style={styles.contextRow}>
                  <View style={styles.contextDot} />
                  <Text style={styles.contextText}>
                    {glucoseContextLabels[latestMeasurement.context]}
                  </Text>
                </View>

                <Text style={styles.detailText}>Latest measurement</Text>
              </View>

              <Pressable
                accessibilityLabel="View glucose history"
                accessibilityRole="button"
                onPress={() => router.push("/history")}
                style={styles.chartArea}
              >
                <Sparkline measurements={measurements} />
                <View style={styles.arrowCircle}>
                  <Text style={styles.arrowText}>{">"}</Text>
                </View>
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
          caption="Glucose log"
          label="Entries"
          progress={0.78}
          value={String(todayMeasurements.length)}
        />
        <MetricTile
          accentColor={colors.primary}
          caption="Coming later"
          label="Steps"
          progress={0.68}
          value="0"
        />
        <MetricTile
          accentColor={colors.purple}
          caption="Not set up"
          label="Medication"
          progress={0.52}
          value="Later"
        />
      </View>

      <Pressable
        accessibilityLabel="Add glucose measurement"
        accessibilityRole="button"
        onPress={() => router.push("/glucose/add")}
        style={({ pressed }) => [
          styles.nextCard,
          pressed && styles.cardPressed
        ]}
      >
        <View style={styles.clockIcon}>
          <View style={styles.clockHandVertical} />
          <View style={styles.clockHandHorizontal} />
        </View>
        <View style={styles.nextCopy}>
          <Text style={styles.nextTitle}>Next up</Text>
          <Text style={styles.nextText}>Add a glucose measurement</Text>
        </View>
        <Text style={styles.nextTiming}>Ready</Text>
        <Text style={styles.rowArrow}>{">"}</Text>
      </Pressable>

      <View style={styles.summaryCard}>
        <View style={styles.summaryTextBlock}>
          <Text style={styles.summaryTitle}>Today summary</Text>
          <Text style={styles.summaryText}>
            Latest glucose is above. Other areas will appear as entries are
            added.
          </Text>
          <Pressable
            accessibilityLabel="Open review"
            accessibilityRole="button"
            onPress={() => router.push("/history")}
            style={styles.summaryButton}
          >
            <Text style={styles.summaryButtonText}>View in Review</Text>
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
        {recentLog.slice(0, 3).map((measurement, index) => (
          <LogRow
            key={measurement.id}
            measurement={measurement}
            showDivider={index < Math.min(recentLog.length, 3) - 1}
          />
        ))}
      </View>
    </ScreenContainer>
  );
}

function formatMeasurementValue(measurement: GlucoseMeasurement): string {
  if (measurement.unit === "mg/dL") {
    return String(Math.round(measurement.value));
  }

  return measurement.value.toFixed(1);
}

function Sparkline({ measurements }: { measurements: GlucoseMeasurement[] }) {
  const values = measurements
    .slice(0, 6)
    .reverse()
    .map((measurement) => measurement.value);
  const displayValues = values.length > 1 ? values : [values[0] ?? 0, values[0] ?? 0];
  const min = Math.min(...displayValues);
  const max = Math.max(...displayValues);
  const range = Math.max(max - min, 1);
  const points = displayValues.map((value, index) => {
    const x =
      displayValues.length === 1
        ? chartWidth / 2
        : (index / (displayValues.length - 1)) * chartWidth;
    const y =
      chartPadding +
      (1 - (value - min) / range) * (chartHeight - chartPadding * 2);

    return { x, y };
  });

  return (
    <View style={styles.sparkline}>
      <View style={[styles.guideLine, styles.guideLineTop]} />
      <View style={[styles.guideLine, styles.guideLineBottom]} />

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
              left: point.x - 4,
              top: point.y - 4
            }
          ]}
        />
      ))}

      <View style={styles.chartLabels}>
        <Text style={styles.chartLabel}>12 AM</Text>
        <Text style={styles.chartLabel}>6 AM</Text>
        <Text style={styles.chartLabel}>Now</Text>
      </View>
    </View>
  );
}

function MetricTile({
  accentColor,
  caption,
  label,
  progress,
  value
}: {
  accentColor: string;
  caption: string;
  label: string;
  progress: number;
  value: string;
}) {
  return (
    <View style={styles.metricTile}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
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
  measurement,
  showDivider
}: {
  measurement: GlucoseMeasurement;
  showDivider: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={`Glucose measurement ${formatMeasurementValue(
        measurement
      )} ${measurement.unit}`}
      accessibilityRole="button"
      onPress={() => router.push("/history")}
      style={[styles.logRow, showDivider && styles.logDivider]}
    >
      <View style={styles.logIcon}>
        <View style={styles.logDrop} />
      </View>
      <View style={styles.logDetails}>
        <Text style={styles.logName}>
          {formatMeasurementValue(measurement)} {measurement.unit}
        </Text>
        <Text style={styles.logMeta}>
          {formatTime(measurement.measuredAt)} - {glucoseContextLabels[measurement.context]}
        </Text>
      </View>
      <Text style={styles.rowArrow}>{">"}</Text>
    </Pressable>
  );
}

const cardShadow = {
  elevation: 3,
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.08,
  shadowRadius: 18
};

const styles = StyleSheet.create({
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.lg
  },
  greeting: {
    color: colors.text,
    fontSize: 27,
    fontWeight: "800",
    letterSpacing: 0,
    marginBottom: spacing.sm
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 16,
    fontWeight: "600"
  },
  notificationButton: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    position: "relative",
    width: 44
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
    backgroundColor: "#F04438",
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
    marginBottom: spacing.md,
    padding: spacing.md
  },
  glucoseTopRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.md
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
    gap: spacing.lg,
    justifyContent: "space-between"
  },
  glucoseValueBlock: {
    flex: 1,
    minWidth: 110
  },
  valueRow: {
    alignItems: "baseline",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  glucoseValue: {
    color: colors.text,
    fontSize: 42,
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
    fontWeight: "600"
  },
  chartArea: {
    minHeight: 116,
    minWidth: 188,
    position: "relative"
  },
  arrowCircle: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    left: -28,
    position: "absolute",
    top: 34,
    width: 36
  },
  arrowText: {
    color: colors.textMuted,
    fontSize: 22,
    fontWeight: "700",
    lineHeight: 24
  },
  sparkline: {
    height: 116,
    position: "relative",
    width: chartWidth
  },
  guideLine: {
    borderColor: "#B7F0CF",
    borderStyle: "dashed",
    borderTopWidth: 1,
    left: 0,
    position: "absolute",
    width: chartWidth
  },
  guideLineTop: {
    top: 25
  },
  guideLineBottom: {
    top: 78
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
    minHeight: 96,
    padding: spacing.md
  },
  metricLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
    marginBottom: spacing.sm
  },
  metricValue: {
    color: colors.text,
    fontSize: 26,
    fontWeight: "900",
    letterSpacing: 0,
    marginBottom: spacing.xs
  },
  metricCaption: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: spacing.md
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
    minHeight: 66,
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
    backgroundColor: "#F7F5FF",
    borderColor: "#DDD6FE",
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md,
    padding: spacing.md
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
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 21,
    marginBottom: spacing.md
  },
  summaryButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    borderColor: "#A5B4FC",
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
    backgroundColor: "#EDE9FE",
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
    backgroundColor: "#FACC15",
    borderRadius: 3,
    height: 6,
    position: "absolute",
    right: 8,
    top: 14,
    width: 6
  },
  summarySparkTwo: {
    backgroundColor: "#FACC15",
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
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 82,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md
  },
  logDivider: {
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth
  },
  logIcon: {
    alignItems: "center",
    backgroundColor: "#EFF6FF",
    borderRadius: radii.md,
    height: 52,
    justifyContent: "center",
    width: 52
  },
  logDrop: {
    backgroundColor: "#F97066",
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
  }
});
