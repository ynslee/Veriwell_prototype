import {
  Pressable,
  Text,
  type PressableProps,
  type StyleProp,
  type ViewStyle
} from "react-native";

import { colors } from "../constants/theme";

interface PrimaryButtonProps extends PressableProps {
  className?: string;
  label: string;
  variant?: "primary" | "secondary";
  style?: StyleProp<ViewStyle>;
}

export function PrimaryButton({
  label,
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
      className={`min-h-[52px] items-center justify-center rounded-md px-xl py-md ${variant === "secondary" ? "bg-surface-muted" : "bg-primary"} ${disabled ? "bg-border" : ""} ${className ?? ""}`}
      style={({ pressed }) => [
        pressed && !disabled && { backgroundColor: colors.primaryPressed },
        style
      ]}
      {...pressableProps}
    >
      <Text
        className={`text-[17px] font-bold ${variant === "secondary" ? "text-primary" : "text-surface"} ${disabled ? "text-disabled" : ""}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
