import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing } from "../../../constants/theme";

interface SummaryMetricProps {
  label: string;
  value: string;
}

export function SummaryMetric({ label, value }: SummaryMetricProps) {
  return (
    <View style={styles.summaryMetric}>
      <Text style={styles.summaryMetricLabel}>{label}</Text>
      <Text style={styles.summaryMetricValue}>{value}</Text>
    </View>
  );
}

interface SummaryInfoRowProps {
  icon: ReactNode;
  label: string;
  value: string;
}

export function SummaryInfoRow({ icon, label, value }: SummaryInfoRowProps) {
  return (
    <View style={styles.summaryInfoRow}>
      <View style={styles.summaryIcon}>{icon}</View>
      <View style={styles.summaryInfoCopy}>
        <Text style={styles.summaryInfoLabel}>{label}</Text>
        <Text style={styles.summaryInfoValue}>{value}</Text>
      </View>
    </View>
  );
}

export function StatusBadge({ label }: { label: string }) {
  return (
    <View style={styles.statusBadge}>
      <Text style={styles.statusBadgeText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryMetric: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    gap: spacing.sm,
    minHeight: 82,
    padding: spacing.md
  },
  summaryMetricLabel: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "800"
  },
  summaryMetricValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "900"
  },
  summaryInfoRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  summaryIcon: {
    alignItems: "center",
    height: 28,
    justifyContent: "center",
    width: 28
  },
  summaryInfoCopy: {
    flex: 1
  },
  summaryInfoLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
    marginBottom: spacing.xs
  },
  summaryInfoValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20
  },
  statusBadge: {
    backgroundColor: colors.accent,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  statusBadgeText: {
    color: colors.surface,
    fontSize: 12,
    fontWeight: "900"
  }
});
