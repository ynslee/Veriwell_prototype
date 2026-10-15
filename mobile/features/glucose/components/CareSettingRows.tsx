import type { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";

import { colors } from "../../../constants/theme";

interface ToggleRowProps {
  accentColor: string;
  enabled: boolean;
  icon: ReactNode;
  label: string;
  onToggle: (enabled: boolean) => void;
  status?: string;
  subtitle: string;
  tone?: "mock" | "placeholder";
}

interface DetailRowProps {
  accentColor: string;
  icon: ReactNode;
  label: string;
  onPress?: () => void;
  status: string;
  subtitle: string;
  tone?: "mock" | "placeholder";
}

export function ToggleRow({
  accentColor,
  enabled,
  icon,
  label,
  onToggle,
  status,
  subtitle,
  tone
}: ToggleRowProps) {
  return (
    <View className={`min-h-[86px] flex-row items-center gap-md border-b border-border px-lg py-md ${getToneClassName(tone)}`} style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>
      <View className="h-[42px] w-[42px] items-center justify-center rounded-[21px]" style={{ backgroundColor: `${accentColor}18` }}>
        {icon}
      </View>

      <View className="flex-1 gap-xs">
        <View className="flex-row flex-wrap items-center justify-between gap-sm">
          <Text className="flex-shrink text-base font-black text-text">{label}</Text>
          {status ? <Text className="text-[13px] font-extrabold text-text-muted">{status}</Text> : null}
        </View>
        <Text className="text-[14px] font-semibold leading-[20px] text-text-muted">{subtitle}</Text>
      </View>

      <Switch
        accessibilityLabel={`${label} setting`}
        onValueChange={onToggle}
        thumbColor={colors.surface}
        trackColor={{
          false: colors.border,
          true: accentColor
        }}
        value={enabled}
      />
    </View>
  );
}

export function DetailRow({
  accentColor,
  icon,
  label,
  onPress,
  status,
  subtitle,
  tone
}: DetailRowProps) {
  return (
    <Pressable
      accessibilityLabel={`${label}, ${status}`}
      accessibilityRole="button"
      onPress={onPress}
      className={`min-h-[86px] flex-row items-center gap-md border-b border-border px-lg py-md ${getToneClassName(tone)}`}
      style={({ pressed }) => [
        { borderBottomWidth: StyleSheet.hairlineWidth },
        pressed && { backgroundColor: colors.surfaceMuted }
      ]}
    >
      <View className="h-[42px] w-[42px] items-center justify-center rounded-[21px]" style={{ backgroundColor: `${accentColor}18` }}>
        {icon}
      </View>

      <View className="flex-1 gap-xs">
        <View className="flex-row flex-wrap items-center justify-between gap-sm">
          <Text className="flex-shrink text-base font-black text-text">{label}</Text>
          <Text className="text-[13px] font-extrabold text-text-muted">{status}</Text>
        </View>
        <Text className="text-[14px] font-semibold leading-[20px] text-text-muted">{subtitle}</Text>
      </View>

      <CaretRightIcon size={20} color={colors.disabled} />
    </Pressable>
  );
}

function getToneClassName(tone?: "mock" | "placeholder") {
  if (tone === "mock") {
    return "border-mock-border bg-mock-surface opacity-[0.72]";
  }

  if (tone === "placeholder") {
    return "border-placeholder-border bg-placeholder-surface opacity-[0.68]";
  }

  return "";
}
