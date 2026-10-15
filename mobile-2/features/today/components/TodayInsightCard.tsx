import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing } from "../../../constants/theme";

interface TodayInsightCardProps {
  onPress: () => void;
}

export function TodayInsightCard({ onPress }: TodayInsightCardProps) {
  return (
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
          onPress={onPress}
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
  }
});
