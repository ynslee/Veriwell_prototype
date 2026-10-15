import { Pressable, StyleSheet, Text, View } from "react-native";

import { EmptyState } from "../../../components/EmptyState";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { colors, radii, spacing } from "../../../constants/theme";
import type { GlucoseMeasurement, GlucoseTarget, GlucoseUnit } from "../types";
import { useGlucoseView } from "../hooks/useGlucoseView";
import { GlucoseTrendChart } from "./GlucoseTrendChart";

interface GlucoseSummaryCardProps {
  glucoseStatus: string | null;
  latestMeasurement: GlucoseMeasurement | null;
  measurements: GlucoseMeasurement[];
  onAddGlucose: () => void;
  onViewHistory: () => void;
  preferredUnit: GlucoseUnit;
  statusColor: string;
  target: GlucoseTarget;
}

export function GlucoseSummaryCard({
  glucoseStatus,
  latestMeasurement,
  measurements,
  onAddGlucose,
  onViewHistory,
  preferredUnit,
  statusColor,
  target
}: GlucoseSummaryCardProps) {
  const { formatGlucoseTarget, formatMeasurementValue, formatTime } = useGlucoseView();

  return (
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
              onPress={onViewHistory}
              style={styles.chartArea}
            >
              <View style={styles.arrowCircle}>
                <Text style={styles.arrowText}>{">"}</Text>
              </View>
              <GlucoseTrendChart measurements={measurements} />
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
              onPress={onAddGlucose}
              variant="secondary"
            />
          }
        />
      )}
    </View>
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
  }
});
