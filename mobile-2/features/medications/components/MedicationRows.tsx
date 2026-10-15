import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";

import { colors } from "../../../constants/theme";
import type { Medication, TodayMedicationDose } from "../types";

import { MedicationIcon } from "./MedicationGlyphs";

interface MedicationRowProps {
  medication: Medication;
  onLog: () => void;
  onOpen: () => void;
}

export function MedicationRow({ medication, onLog, onOpen }: MedicationRowProps) {
  return (
    <View className="min-h-[70px] flex-row items-center gap-md rounded-md border border-border bg-surface px-md py-sm" style={{ borderWidth: StyleSheet.hairlineWidth }}>
      <MedicationIcon color={medication.accentColor} type={medication.type} />
      <Pressable
        accessibilityLabel={`Open ${medication.name}`}
        accessibilityRole="button"
        onPress={onOpen}
        className="min-h-[48px] flex-1 justify-center gap-xs rounded-sm"
        style={({ pressed }) => pressed ? { opacity: 0.72 } : undefined}
      >
        <Text className="text-base font-black text-text">{medication.name}</Text>
        <Text className="text-[14px] font-semibold leading-[19px] text-text-muted">{medication.schedule}</Text>
      </Pressable>
      <Pressable
        accessibilityLabel={`Log ${medication.name}`}
        accessibilityRole="button"
        onPress={onLog}
        className="min-h-[38px] min-w-[62px] items-center justify-center rounded-pill bg-primary px-md"
        style={({ pressed }) => pressed ? { backgroundColor: colors.primaryPressed } : undefined}
      >
        <Text className="text-[14px] font-extrabold text-surface">Log</Text>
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
  const isTaken = dose.status === "taken";

  return (
    <View className={`min-h-[70px] flex-row items-center gap-md rounded-md border border-border px-md py-sm ${isTaken ? "bg-surface-muted" : "bg-surface"}`} style={{ borderWidth: StyleSheet.hairlineWidth }}>
      <MedicationIcon
        color={medication?.accentColor ?? colors.primary}
        type={medication?.type ?? "pill"}
      />
      <Pressable
        accessibilityLabel={`Open ${dose.name}`}
        accessibilityRole="button"
        onPress={onOpen}
        className="min-h-[48px] flex-1 justify-center gap-xs rounded-sm"
        style={({ pressed }) => pressed ? { opacity: 0.72 } : undefined}
      >
        <Text className="text-base font-black text-text">{dose.name}</Text>
        <Text className="text-[14px] font-semibold leading-[19px] text-text-muted">
          {dose.dose} - {dose.time}
        </Text>
      </Pressable>
      {isTaken ? (
        <View className="min-h-[34px] min-w-[72px] items-center justify-center rounded-pill border border-accent bg-surface px-md" style={{ borderWidth: StyleSheet.hairlineWidth }}>
          <Text className="text-[13px] font-extrabold text-accent">Taken</Text>
        </View>
      ) : (
        <Pressable
          accessibilityLabel={`Log ${dose.name}`}
          accessibilityRole="button"
          onPress={onLog}
          className="min-h-[38px] min-w-[62px] items-center justify-center rounded-pill bg-primary px-md"
          style={({ pressed }) => pressed ? { backgroundColor: colors.primaryPressed } : undefined}
        >
          <Text className="text-[14px] font-extrabold text-surface">Log</Text>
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
      className="mb-md min-h-[52px] flex-row items-center gap-md rounded-md border border-border bg-surface px-lg"
      style={({ pressed }) => [
        { borderWidth: StyleSheet.hairlineWidth },
        pressed && { backgroundColor: colors.surfaceMuted }
      ]}
    >
      <View className="h-[30px] w-[30px] items-center justify-center rounded-[15px] border" style={{ borderColor: accentColor }}>{icon}</View>
      <Text className="flex-1 text-[15px] font-extrabold text-text">{label}</Text>
      <CaretRightIcon size={20} color={colors.textMuted} />
    </Pressable>
  );
}

interface PagerDotsProps {
  activeIndex: number;
  count: number;
  onDotPress?: (index: number) => void;
}

export function PagerDots({ activeIndex, count, onDotPress }: PagerDotsProps) {
  return (
    <View accessibilityLabel={`${count} medication pages`} className="flex-row items-center justify-center gap-sm pt-md">
      {Array.from({ length: count }, (_, index) => (
        <Pressable
          accessibilityLabel={`Show medication page ${index + 1}`}
          accessibilityRole="button"
          key={index}
          onPress={() => onDotPress?.(index)}
          className={`h-[8px] rounded-[4px] ${index === activeIndex ? "w-[18px] bg-primary" : "w-[8px] bg-border"}`}
          pointerEvents={onDotPress ? "auto" : "none"}
        />
      ))}
    </View>
  );
}
