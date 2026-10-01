import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, spacing } from "../constants/theme";

interface EmptyStateProps {
  title: string;
  action?: ReactNode;
}

export function EmptyState({ title, action }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>{title}</Text>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md
  },
  text: {
    color: colors.textMuted,
    fontSize: 16,
    lineHeight: 23
  },
  action: {
    alignSelf: "flex-start"
  }
});
