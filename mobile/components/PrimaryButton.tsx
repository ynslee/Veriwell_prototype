import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type ViewStyle
} from "react-native";

import { colors, radii, spacing } from "../constants/theme";

interface PrimaryButtonProps extends PressableProps {
  label: string;
  leadingIcon?: ReactNode;
  variant?: "primary" | "secondary";
  style?: StyleProp<ViewStyle>;
}

export function PrimaryButton({
  label,
  leadingIcon,
  variant = "primary",
  disabled,
  style,
  ...pressableProps
}: PrimaryButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        variant === "secondary" && styles.secondaryButton,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style
      ]}
      {...pressableProps}
    >
      {leadingIcon}
      <Text
        style={[
          styles.label,
          variant === "secondary" && styles.secondaryLabel,
          disabled && styles.disabledLabel
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    minHeight: 52,
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md
  },
  secondaryButton: {
    backgroundColor: colors.surfaceMuted
  },
  pressed: {
    backgroundColor: colors.primaryPressed
  },
  disabled: {
    backgroundColor: colors.border
  },
  label: {
    color: colors.surface,
    fontSize: 17,
    fontWeight: "700"
  },
  secondaryLabel: {
    color: colors.primary
  },
  disabledLabel: {
    color: colors.disabled
  }
});
