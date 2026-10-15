import { StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing } from "../../../constants/theme";
import type { MedicationScheduleDose } from "../types";

import { FormField, ToggleRow } from "./MedicationForm";

interface StepHeaderProps {
  number: string;
  title: string;
}

export function StepHeader({ number, title }: StepHeaderProps) {
  return (
    <View style={styles.stepHeader}>
      <View style={styles.stepNumber}>
        <Text style={styles.stepNumberText}>{number}</Text>
      </View>
      <Text style={styles.stepTitle}>{title}</Text>
    </View>
  );
}

interface ScheduleDoseCardProps {
  dose: MedicationScheduleDose;
  index: number;
  onQuantityChange: (value: string) => void;
  onReminderToggle: () => void;
  onTagChange: (value: string) => void;
  onTimeChange: (value: string) => void;
  strengthHint: string;
}

export function ScheduleDoseCard({
  dose,
  index,
  onQuantityChange,
  onReminderToggle,
  onTagChange,
  onTimeChange,
  strengthHint
}: ScheduleDoseCardProps) {
  return (
    <View style={styles.doseCard}>
      <Text style={styles.doseTitle}>{dose.label || `Dose ${index + 1}`}</Text>
      <Text style={styles.repeatLabel}>Repeats on *</Text>
      <View style={styles.dayRow}>
        {dose.days.map((day, dayIndex) => (
          <View key={`${day}-${dayIndex}`} style={styles.dayDot}>
            <Text style={styles.dayDotText}>{day}</Text>
          </View>
        ))}
      </View>

      <View style={styles.twoColumnRow}>
        <View style={styles.fieldHalf}>
          <FormField label="Time *" onChangeText={onTimeChange} value={dose.time} />
        </View>
        <View style={styles.fieldHalf}>
          <FormField label="Tag (Optional)" onChangeText={onTagChange} value={dose.tag} />
        </View>
      </View>
      <FormField
        helper={strengthHint}
        label="Dose Quantity *"
        onChangeText={onQuantityChange}
        placeholder="Type amount"
        value={dose.quantity}
      />
      <ToggleRow
        enabled={dose.reminderEnabled}
        label="Send reminder notification"
        onPress={onReminderToggle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stepHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md
  },
  stepNumber: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36
  },
  stepNumberText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: "900"
  },
  stepTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900"
  },
  doseCard: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.lg,
    padding: spacing.md
  },
  doseTitle: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: "900",
    marginBottom: spacing.sm
  },
  repeatLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: spacing.sm
  },
  dayRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    marginBottom: spacing.md
  },
  dayDot: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: 12,
    height: 24,
    justifyContent: "center",
    width: 24
  },
  dayDotText: {
    color: colors.surface,
    fontSize: 11,
    fontWeight: "900"
  },
  twoColumnRow: {
    flexDirection: "row",
    gap: spacing.md
  },
  fieldHalf: {
    flex: 1
  }
});
