import { useTranslation } from "react-i18next";
import { useTimePreferences } from "../../../hooks/useTimePreferences";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, opacity, sizing } from "../../../constants/tokens";
import type { Medication, TodayMedicationDose } from "../types";

import { MedicationIcon } from "./MedicationGlyphs";

interface MedicationRowProps {
  medication: Medication;
  onLog: () => void;
  onOpen: () => void;
}

export function MedicationRow({ medication, onLog, onOpen }: MedicationRowProps) {
  const { t } = useTranslation(["medications"]);
  return (
    <View className="flex-row flex-wrap items-center gap-md rounded-md border border-border bg-surface px-md py-sm" style={{ borderWidth: StyleSheet.hairlineWidth }}>
      <MedicationIcon color={medication.accentColor} type={medication.type} />
      <Pressable
        accessibilityLabel={t("medications:rows.openLabel", { name: medication.name })}
        accessibilityRole="button"
        onPress={onOpen}
        className="min-h-touch min-w-0 flex-1 basis-1/3 justify-center gap-xs rounded-sm"
        style={({ pressed }) => pressed ? { opacity: opacity.mock } : undefined}
      >
        <Text variant="small" weight="black">{medication.name}</Text>
        <Text variant="small" weight="semibold" tone="muted">{medication.schedule}</Text>
      </Pressable>
      <Pressable
        accessibilityLabel={t("medications:rows.logLabel", { name: medication.name })}
        accessibilityRole="button"
        onPress={onLog}
        className="min-h-touch-compact min-w-5xl max-w-full items-center justify-center rounded-full bg-primary px-md py-sm"
        style={({ pressed }) => pressed ? { backgroundColor: colors.primaryPressed } : undefined}
      >
        <Text variant="small" weight="extrabold" tone="inverse" constrained className="text-center">{t("medications:log.submitButton")}</Text>
      </Pressable>
    </View>
  );
}

interface TodayMedicationRowProps {
  dose: TodayMedicationDose;
  medication?: Medication;
  onLog: () => void;
  onOpen: () => void;
}

export function TodayMedicationRow({
  dose,
  medication,
  onLog,
  onOpen
}: TodayMedicationRowProps) {
  const { t } = useTranslation(["medications"]);
  const { formatClockTime } = useTimePreferences();
  const isTaken = dose.status === "taken";

  return (
    <View className={`flex-row flex-wrap items-center gap-md rounded-md border border-border px-md py-sm ${isTaken ? "bg-surface-muted" : "bg-surface"}`} style={{ borderWidth: StyleSheet.hairlineWidth }}>
      <MedicationIcon
        color={medication?.accentColor ?? colors.primary}
        type={medication?.type ?? "pill"}
      />
      <Pressable
        accessibilityLabel={t("medications:rows.openLabel", { name: dose.name })}
        accessibilityRole="button"
        onPress={onOpen}
        className="min-h-touch min-w-0 flex-1 basis-1/3 justify-center gap-xs rounded-sm"
        style={({ pressed }) => pressed ? { opacity: opacity.mock } : undefined}
      >
        <Text variant="small" weight="black">{dose.name}</Text>
        <Text variant="small" weight="semibold" tone="muted">
          {t("medications:rows.doseDescription", { dose: dose.dose, time: formatClockTime(dose.time) })}
        </Text>
      </Pressable>
      {isTaken ? (
        <View className="max-w-full items-center justify-center rounded-full border border-accent bg-surface px-md py-sm" style={{ borderWidth: StyleSheet.hairlineWidth }}>
          <Text variant="caption" weight="extrabold" constrained className="text-center" style={{ color: colors.accent }}>{t("medications:status.takenLabel")}</Text>
        </View>
      ) : (
        <Pressable
          accessibilityLabel={t("medications:rows.logLabel", { name: dose.name })}
          accessibilityRole="button"
          onPress={onLog}
          className="min-h-touch-compact min-w-5xl max-w-full items-center justify-center rounded-full bg-primary px-md py-sm"
          style={({ pressed }) => pressed ? { backgroundColor: colors.primaryPressed } : undefined}
        >
          <Text variant="small" weight="extrabold" tone="inverse" constrained className="text-center">{t("medications:log.submitButton")}</Text>
        </Pressable>
      )}
    </View>
  );
}

interface ActionRowProps {
  accentColor: string;
  icon: ReactNode;
  label: string;
  onPress: () => void;
}

export function ActionRow({ accentColor, icon, label, onPress }: ActionRowProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      className="mb-md min-h-button flex-row items-center gap-md rounded-md border border-border bg-surface px-lg py-sm"
      style={({ pressed }) => [
        { borderWidth: StyleSheet.hairlineWidth },
        pressed && { backgroundColor: colors.surfaceMuted }
      ]}
    >
      <View className="size-avatar-sm shrink-0 items-center justify-center rounded-full border" style={{ borderColor: accentColor }}>{icon}</View>
      <Text variant="body" weight="extrabold" className="min-w-0 flex-1">{label}</Text>
      <CaretRightIcon size={sizing["icon-sm"]} color={colors.textMuted} />
    </Pressable>
  );
}

interface PagerDotsProps {
  activeIndex: number;
  count: number;
  onDotPress?: (index: number) => void;
}

export function PagerDots({ activeIndex, count, onDotPress }: PagerDotsProps) {
  const { t } = useTranslation(["medications"]);
  return (
    <View accessibilityLabel={t("medications:rows.pagesLabel", { count })} className="flex-row flex-wrap items-center justify-center pt-md">
      {Array.from({ length: count }, (_, index) => (
        <Pressable
          accessibilityLabel={t("medications:rows.pageButtonLabel", { number: index + 1 })}
          accessibilityRole="button"
          accessibilityState={{ selected: index === activeIndex }}
          key={index}
          onPress={() => onDotPress?.(index)}
          className="size-touch-compact items-center justify-center"
          style={{ pointerEvents: onDotPress ? "auto" : "none" }}
        >
          <View className={`h-sm rounded-xs ${index === activeIndex ? "w-lg bg-primary" : "w-sm bg-border"}`} />
        </Pressable>
      ))}
    </View>
  );
}
