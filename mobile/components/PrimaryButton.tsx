import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle
} from "react-native";
import type { ReactNode } from "react";

import { colors } from "../constants/theme";
import { Text } from "./ui/Text";

interface PrimaryButtonProps extends PressableProps {
  className?: string;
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
  className,
  style,
  ...pressableProps
}: PrimaryButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      className={`min-h-button max-w-full items-center justify-center rounded-md px-xl py-md ${disabled ? "bg-border" : variant === "secondary" ? "bg-surface-muted" : "bg-primary"} ${className ?? ""}`}
      style={({ pressed }) => [
        pressed && !disabled && { backgroundColor: colors.primaryPressed },
        style
      ]}
      {...pressableProps}
    >
      {leadingIcon}
      <Text
        variant="body-lg"
        weight="bold"
        constrained
        tone={variant === "secondary" ? "primary" : "inverse"}
        className="min-w-0 shrink text-center"
        style={disabled ? { color: colors.disabled } : undefined}
      >
        {label}
      </Text>
    </Pressable>
  );
}
