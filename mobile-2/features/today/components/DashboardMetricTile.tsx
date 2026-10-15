import { StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing } from "../../../constants/theme";

interface DashboardMetricTileProps {
  accentColor: string;
  caption: string;
  label: string;
  progress: number;
  tone?: "mock";
  unit?: string;
  value: string;
}

export function DashboardMetricTile({
  accentColor,
  caption,
  label,
  progress,
  tone,
  unit,
  value
}: DashboardMetricTileProps) {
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

const cardShadow = {
  elevation: 3,
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.07,
  shadowRadius: 16
};

const styles = StyleSheet.create({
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
  }
});
