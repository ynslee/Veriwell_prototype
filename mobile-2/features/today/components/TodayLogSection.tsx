import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing } from "../../../constants/theme";
import { useGlucose } from "../../glucose/hooks/GlucoseProvider";
import { useGlucoseView } from "../../glucose/hooks/useGlucoseView";
import type { GlucoseMeasurement } from "../../glucose/types";

interface TodayLogSectionProps {
  measurements: GlucoseMeasurement[];
  onOpenHistory: () => void;
}

export function TodayLogSection({ measurements, onOpenHistory }: TodayLogSectionProps) {
  return (
    <>
      <View style={styles.logHeader}>
        <Text style={styles.logTitle}>Today log</Text>
        <Pressable
          accessibilityLabel="See all glucose history"
          accessibilityRole="button"
          onPress={onOpenHistory}
        >
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      </View>

      <View style={styles.logCard}>
        <MealLogRow onOpenHistory={onOpenHistory} />
        {measurements.slice(0, 2).map((measurement) => (
          <LogRow
            key={measurement.id}
            measurement={measurement}
            onOpenHistory={onOpenHistory}
          />
        ))}
      </View>
    </>
  );
}

function LogRow({
  measurement,
  onOpenHistory
}: {
  measurement: GlucoseMeasurement;
  onOpenHistory: () => void;
}) {
  const { preferredUnit } = useGlucose();
  const { formatMeasurementValue, formatTime, glucoseContextLabels } = useGlucoseView();
  return (
    <Pressable
      accessibilityLabel={`Glucose measurement ${formatMeasurementValue(
        measurement, preferredUnit
      )} ${preferredUnit}`}
      accessibilityRole="button"
      onPress={onOpenHistory}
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

function MealLogRow({ onOpenHistory }: { onOpenHistory: () => void }) {
  return (
    <Pressable
      accessibilityLabel="Breakfast, 7:15 AM, 45 grams carbs"
      accessibilityRole="button"
      onPress={onOpenHistory}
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
  mockedSurface: {
    backgroundColor: colors.mockSurface,
    borderColor: colors.mockBorder,
    opacity: 0.72
  },
  rowArrow: {
    color: colors.disabled,
    fontSize: 24,
    fontWeight: "700"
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
