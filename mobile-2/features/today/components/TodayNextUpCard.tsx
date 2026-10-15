import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing } from "../../../constants/theme";

interface TodayNextUpCardProps {
  onPress: () => void;
}

export function TodayNextUpCard({ onPress }: TodayNextUpCardProps) {
  return (
    <Pressable
      accessibilityLabel="View lunch reminder"
      accessibilityRole="button"
      onPress={onPress}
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
  mockedSurface: {
    backgroundColor: colors.mockSurface,
    borderColor: colors.mockBorder,
    opacity: 0.72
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
  }
});
