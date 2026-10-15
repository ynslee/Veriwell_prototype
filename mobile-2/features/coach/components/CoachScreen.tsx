import { StyleSheet, Text, View } from "react-native";

import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { colors, spacing } from "../../../constants/theme";

export function CoachScreen() {
  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>Coach</Text>
        <Text style={styles.subtitle}>Personalized coaching will be added later.</Text>
      </View>

      <SectionCard
        style={styles.placeholderCard}
        title="Insights"
        titleStyle={styles.placeholderTitle}
      >
        <Text style={styles.placeholder}>Insights are not available in this prototype.</Text>
      </SectionCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: spacing.xl
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: 0,
    marginBottom: spacing.sm
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 16,
    lineHeight: 23
  },
  placeholder: {
    color: colors.placeholderText,
    fontSize: 16,
    lineHeight: 23
  },
  placeholderCard: {
    backgroundColor: colors.placeholderSurface,
    borderColor: colors.placeholderBorder,
    opacity: 0.72
  },
  placeholderTitle: {
    color: colors.placeholderText
  }
});
