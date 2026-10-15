import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { colors, radii, spacing } from "../../../constants/theme";
import type { MedicationScheduleDose, MedicationSearchItem } from "../types";

import {
  EditGlyph,
  SearchGlyph,
  TrashGlyph
} from "./MedicationGlyphs";
import { FormField, ToggleRow } from "./MedicationForm";

interface OptionChipProps {
  label: string;
  onPress: () => void;
  selected?: boolean;
}

export function OptionChip({ label, onPress, selected = false }: OptionChipProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.optionChip,
        selected && styles.optionChipSelected,
        pressed && styles.pressed
      ]}
    >
      <Text style={[styles.optionChipText, selected && styles.optionChipTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

interface SearchInputProps {
  onChangeText: (value: string) => void;
  placeholder: string;
  value: string;
}

export function SearchInput({ onChangeText, placeholder, value }: SearchInputProps) {
  return (
    <View style={styles.searchInput}>
      <TextInput
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={styles.searchTextInput}
        value={value}
      />
      <SearchGlyph />
    </View>
  );
}

interface SelectableFieldProps {
  helper?: string;
  label: string;
  onPress: () => void;
  placeholder: string;
  trailing?: ReactNode;
  value?: string;
}

export function SelectableField({
  helper,
  label,
  onPress,
  placeholder,
  trailing,
  value
}: SelectableFieldProps) {
  return (
    <View style={styles.selectableWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {helper ? <Text style={styles.fieldHelper}>{helper}</Text> : null}
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.selectableField, pressed && styles.pressed]}
      >
        <Text style={[styles.selectableValue, !value && styles.placeholder]}>
          {value || placeholder}
        </Text>
        {trailing ? <View>{trailing}</View> : null}
      </Pressable>
    </View>
  );
}

interface MedicationSearchRowProps {
  item: MedicationSearchItem;
  onDelete?: () => void;
  onEdit?: () => void;
  onSelect: () => void;
}

export function MedicationSearchRow({
  item,
  onDelete,
  onEdit,
  onSelect
}: MedicationSearchRowProps) {
  return (
    <View style={styles.searchRow}>
      <Pressable
        accessibilityLabel={`Choose ${item.name}`}
        accessibilityRole="button"
        onPress={onSelect}
        style={({ pressed }) => [styles.searchRowMain, pressed && styles.pressed]}
      >
        <View style={styles.searchAvatar}>
          <Text style={styles.searchAvatarText}>{item.name.slice(0, 1).toUpperCase()}</Text>
        </View>
        <Text style={styles.searchName}>{item.name}</Text>
        <View style={styles.sourcePill}>
          <Text style={styles.sourcePillText}>
            {item.source === "manual" ? "Added by you" : "List"}
          </Text>
        </View>
      </Pressable>

      {onEdit ? (
        <Pressable
          accessibilityLabel={`Edit ${item.name}`}
          accessibilityRole="button"
          onPress={onEdit}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <EditGlyph />
        </Pressable>
      ) : null}

      {onDelete ? (
        <Pressable
          accessibilityLabel={`Delete ${item.name}`}
          accessibilityRole="button"
          onPress={onDelete}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <TrashGlyph />
        </Pressable>
      ) : null}
    </View>
  );
}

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

interface SummaryMetricProps {
  label: string;
  value: string;
}

export function SummaryMetric({ label, value }: SummaryMetricProps) {
  return (
    <View style={styles.summaryMetric}>
      <Text style={styles.summaryMetricLabel}>{label}</Text>
      <Text style={styles.summaryMetricValue}>{value}</Text>
    </View>
  );
}

interface SummaryInfoRowProps {
  icon: ReactNode;
  label: string;
  value: string;
}

export function SummaryInfoRow({ icon, label, value }: SummaryInfoRowProps) {
  return (
    <View style={styles.summaryInfoRow}>
      <View style={styles.summaryIcon}>{icon}</View>
      <View style={styles.summaryInfoCopy}>
        <Text style={styles.summaryInfoLabel}>{label}</Text>
        <Text style={styles.summaryInfoValue}>{value}</Text>
      </View>
    </View>
  );
}

export function StatusBadge({ label }: { label: string }) {
  return (
    <View style={styles.statusBadge}>
      <Text style={styles.statusBadgeText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  optionChip: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  optionChipSelected: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.primary,
    borderWidth: 2
  },
  optionChipText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800"
  },
  optionChipTextSelected: {
    color: colors.primary
  },
  pressed: {
    opacity: 0.72
  },
  searchInput: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 54,
    minWidth: 248,
    paddingHorizontal: spacing.lg
  },
  searchTextInput: {
    color: colors.text,
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    minHeight: 48,
    padding: 0
  },
  selectableWrap: {
    gap: spacing.sm,
    marginBottom: spacing.lg
  },
  fieldLabel: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800"
  },
  fieldHelper: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
    marginTop: -spacing.xs
  },
  selectableField: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md
  },
  selectableValue: {
    color: colors.text,
    flex: 1,
    fontSize: 15,
    fontWeight: "700"
  },
  placeholder: {
    color: colors.disabled
  },
  searchRow: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 58,
    paddingHorizontal: spacing.md
  },
  searchRowMain: {
    alignItems: "center",
    borderRadius: radii.sm,
    flex: 1,
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 52
  },
  searchAvatar: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: 20,
    height: 40,
    justifyContent: "center",
    width: 40
  },
  searchAvatarText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: "900"
  },
  searchName: {
    color: colors.text,
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "800"
  },
  sourcePill: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs
  },
  sourcePillText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "800"
  },
  iconButton: {
    alignItems: "center",
    borderRadius: radii.pill,
    height: 36,
    justifyContent: "center",
    width: 36
  },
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
  },
  summaryMetric: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    gap: spacing.sm,
    minHeight: 82,
    padding: spacing.md
  },
  summaryMetricLabel: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "800"
  },
  summaryMetricValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "900"
  },
  summaryInfoRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  summaryIcon: {
    alignItems: "center",
    height: 28,
    justifyContent: "center",
    width: 28
  },
  summaryInfoCopy: {
    flex: 1
  },
  summaryInfoLabel: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
    marginBottom: spacing.xs
  },
  summaryInfoValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20
  },
  statusBadge: {
    backgroundColor: colors.accent,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  statusBadgeText: {
    color: colors.surface,
    fontSize: 12,
    fontWeight: "900"
  }
});
