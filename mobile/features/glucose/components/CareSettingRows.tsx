import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, sizing, spacing } from "../../../constants/tokens";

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
  const { t } = useTranslation(["settings"]);
  return (
    <View className={`min-h-setting-row-min flex-row flex-wrap items-center gap-md border-b border-border px-lg py-md ${getToneClassName(tone)}`} style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>
      <View className="size-avatar-md shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: `${accentColor}18` }}>
        {icon}
      </View>

      <View className="min-w-0 flex-1 basis-1/2 gap-xs">
        <View className="flex-row flex-wrap items-center justify-between gap-sm">
          <Text variant="small" weight="black" className="max-w-full shrink">{label}</Text>
          {status ? <Text variant="caption" weight="extrabold" tone="muted" className="max-w-full shrink">{status}</Text> : null}
        </View>
        <Text variant="small" weight="semibold" tone="muted">{subtitle}</Text>
      </View>

      <View className="min-h-touch-compact shrink-0 items-center justify-center">
        <Switch
          accessibilityLabel={t("settings:screen.toggleLabel", { label })}
          hitSlop={spacing.sm}
          onValueChange={onToggle}
          thumbColor={colors.surface}
          trackColor={{
            false: colors.border,
            true: accentColor
          }}
          value={enabled}
        />
      </View>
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
  const { t } = useTranslation(["settings"]);
  return (
    <Pressable
      accessibilityLabel={t("settings:screen.detailLabel", { label, status })}
      accessibilityRole="button"
      onPress={onPress}
      className={`min-h-setting-row-min flex-row flex-wrap items-center gap-md border-b border-border px-lg py-md ${getToneClassName(tone)}`}
      style={({ pressed }) => [
        { borderBottomWidth: StyleSheet.hairlineWidth },
        pressed && { backgroundColor: colors.surfaceMuted }
      ]}
    >
      <View className="size-avatar-md shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: `${accentColor}18` }}>
        {icon}
      </View>

      <View className="min-w-0 flex-1 basis-1/2 gap-xs">
        <View className="flex-row flex-wrap items-center justify-between gap-sm">
          <Text variant="small" weight="black" className="max-w-full shrink">{label}</Text>
          <Text variant="caption" weight="extrabold" tone="muted" className="max-w-full shrink">{status}</Text>
        </View>
        <Text variant="small" weight="semibold" tone="muted">{subtitle}</Text>
      </View>

      <CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} />
    </Pressable>
  );
}

function getToneClassName(tone?: "mock" | "placeholder") {
  if (tone === "mock") {
    return "border-mock-border bg-mock-surface opacity-mock";
  }

  if (tone === "placeholder") {
    return "border-placeholder-border bg-placeholder-surface opacity-placeholder-soft";
  }

  return "";
}
