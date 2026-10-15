import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { colors, spacing } from "../constants/theme";
import type { GlucoseMeasurement } from "../features/glucose/types";
import { formatTime } from "../utils/date";
import { useGlucose } from "../features/glucose/hooks/GlucoseProvider";
import { formatMeasurementValue, glucoseContextLabels } from "../features/glucose/services/glucose";

interface GlucoseCardProps {
  measurement: GlucoseMeasurement;
  showHistoryLink?: boolean;
}

export function GlucoseCard({
  measurement,
  showHistoryLink = true
}: GlucoseCardProps) {
  const { preferredUnit } = useGlucose();
  return (
    <View>
      <Text style={styles.value}>
        {formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}
      </Text>
      <View style={styles.metaRow}>
        <Text style={styles.meta}>{glucoseContextLabels[measurement.context]}</Text>
        <Text style={styles.meta}>{formatTime(measurement.measuredAt)}</Text>
      </View>

      {showHistoryLink ? (
        <Link href="/history" style={styles.link}>
          View history
        </Link>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  value: {
    color: colors.text,
    fontSize: 34,
    fontWeight: "800",
    letterSpacing: 0,
    marginBottom: spacing.sm
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    marginBottom: spacing.lg
  },
  meta: {
    color: colors.textMuted,
    fontSize: 16,
    lineHeight: 23
  },
  link: {
    color: colors.accent,
    fontSize: 16,
    fontWeight: "700"
  }
});
