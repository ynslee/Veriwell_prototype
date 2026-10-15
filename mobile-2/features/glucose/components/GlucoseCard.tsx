import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { colors, spacing } from "../../../constants/theme";
import type { GlucoseMeasurement } from "../types";
import { useGlucoseCardData } from "../hooks/useGlucosePresentation";

interface GlucoseCardProps {
  measurement: GlucoseMeasurement;
  showHistoryLink?: boolean;
}

export function GlucoseCard({
  measurement,
  showHistoryLink = true
}: GlucoseCardProps) {
  const { contextLabel, displayValue, preferredUnit, timeLabel } = useGlucoseCardData(measurement);
  return (
    <View>
      <Text style={styles.value}>
        {displayValue} {preferredUnit}
      </Text>
      <View style={styles.metaRow}>
        <Text style={styles.meta}>{contextLabel}</Text>
        <Text style={styles.meta}>{timeLabel}</Text>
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
