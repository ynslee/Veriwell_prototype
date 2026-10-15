import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing } from "../../../constants/theme";
import type { Medication, TodayMedicationDose } from "../types";

import { MedicationIcon } from "./MedicationGlyphs";

interface MedicationRowProps {
  medication: Medication;
  onLog: () => void;
  onOpen: () => void;
}

export function MedicationRow({ medication, onLog, onOpen }: MedicationRowProps) {
  return (
    <View style={styles.medicationRow}>
      <MedicationIcon color={medication.accentColor} type={medication.type} />
      <Pressable
        accessibilityLabel={`Open ${medication.name}`}
        accessibilityRole="button"
        onPress={onOpen}
        style={({ pressed }) => [styles.medicationCopy, pressed && styles.copyPressed]}
      >
        <Text style={styles.medicationName}>{medication.name}</Text>
        <Text style={styles.medicationSchedule}>{medication.schedule}</Text>
      </Pressable>
      <Pressable
        accessibilityLabel={`Log ${medication.name}`}
        accessibilityRole="button"
        onPress={onLog}
        style={({ pressed }) => [styles.logButton, pressed && styles.logButtonPressed]}
      >
        <Text style={styles.logButtonText}>Log</Text>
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
    <View style={[styles.medicationRow, isTaken && styles.takenRow]}>
      <MedicationIcon
        color={medication?.accentColor ?? colors.primary}
        type={medication?.type ?? "pill"}
      />
      <Pressable
        accessibilityLabel={`Open ${dose.name}`}
        accessibilityRole="button"
        onPress={onOpen}
        style={({ pressed }) => [styles.medicationCopy, pressed && styles.copyPressed]}
      >
        <Text style={styles.medicationName}>{dose.name}</Text>
        <Text style={styles.medicationSchedule}>
          {dose.dose} - {dose.time}
        </Text>
      </Pressable>
      {isTaken ? (
        <View style={styles.statusPill}>
          <Text style={styles.statusPillText}>Taken</Text>
        </View>
      ) : (
        <Pressable
          accessibilityLabel={`Log ${dose.name}`}
          accessibilityRole="button"
          onPress={onLog}
          style={({ pressed }) => [styles.logButton, pressed && styles.logButtonPressed]}
        >
          <Text style={styles.logButtonText}>Log</Text>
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
      style={({ pressed }) => [styles.actionRow, pressed && styles.pressedCard]}
    >
      <View style={[styles.actionIcon, { borderColor: accentColor }]}>{icon}</View>
      <Text style={styles.actionLabel}>{label}</Text>
      <Text style={styles.rowArrow}>{">"}</Text>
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
    <View accessibilityLabel={`${count} medication pages`} style={styles.dots}>
      {Array.from({ length: count }, (_, index) => (
        <Pressable
          accessibilityLabel={`Show medication page ${index + 1}`}
          accessibilityRole="button"
          key={index}
          onPress={() => onDotPress?.(index)}
          style={[
            styles.dot,
            index === activeIndex && styles.activeDot,
            !onDotPress && styles.passiveDot
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  medicationRow: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 70,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  takenRow: {
    backgroundColor: colors.surfaceMuted
  },
  medicationCopy: {
    borderRadius: radii.sm,
    flex: 1,
    gap: spacing.xs,
    minHeight: 48,
    justifyContent: "center"
  },
  copyPressed: {
    opacity: 0.72
  },
  medicationName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900"
  },
  medicationSchedule: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 19
  },
  logButton: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    justifyContent: "center",
    minHeight: 38,
    minWidth: 62,
    paddingHorizontal: spacing.md
  },
  logButtonPressed: {
    backgroundColor: colors.primaryPressed
  },
  logButtonText: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: "800"
  },
  statusPill: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.accent,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: "center",
    minHeight: 34,
    minWidth: 72,
    paddingHorizontal: spacing.md
  },
  statusPillText: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: "800"
  },
  actionRow: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg
  },
  pressedCard: {
    backgroundColor: colors.surfaceMuted
  },
  actionIcon: {
    alignItems: "center",
    borderRadius: 15,
    borderWidth: 1,
    height: 30,
    justifyContent: "center",
    width: 30
  },
  actionLabel: {
    color: colors.text,
    flex: 1,
    fontSize: 15,
    fontWeight: "800"
  },
  rowArrow: {
    color: colors.disabled,
    fontSize: 20,
    fontWeight: "800"
  },
  dots: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    paddingTop: spacing.md
  },
  dot: {
    backgroundColor: colors.border,
    borderRadius: 4,
    height: 8,
    width: 8
  },
  activeDot: {
    backgroundColor: colors.primary,
    width: 18
  },
  passiveDot: {
    pointerEvents: "none"
  }
});
