import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing } from "../../../constants/theme";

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
  }
});
