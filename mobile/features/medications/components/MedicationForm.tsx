import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps
} from "react-native";

import { colors, radii, spacing } from "../../../constants/theme";

import { BackGlyph, CheckGlyph } from "./MedicationGlyphs";

interface MedicationScreenHeaderProps {
  onBack: () => void;
  title: string;
}

export function MedicationScreenHeader({ onBack, title }: MedicationScreenHeaderProps) {
  return (
    <View style={styles.screenHeader}>
      <Pressable
        accessibilityLabel="Go back"
        accessibilityRole="button"
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, pressed && styles.controlPressed]}
      >
        <BackGlyph />
      </Pressable>
      <Text style={styles.screenTitle}>{title}</Text>
    </View>
  );
}

interface FormFieldProps extends TextInputProps {
  helper?: string;
  label: string;
  trailing?: ReactNode;
}

export function FormField({ helper, label, multiline, style, trailing, ...props }: FormFieldProps) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {helper ? <Text style={styles.fieldHelper}>{helper}</Text> : null}
      <View style={[styles.inputWrap, multiline && styles.multilineWrap]}>
        <TextInput
          multiline={multiline}
          placeholderTextColor={colors.disabled}
          style={[styles.input, multiline && styles.multilineInput, style]}
          {...props}
        />
        {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>
    </View>
  );
}

interface DetailRowProps {
  label: string;
  value: string;
}

export function DetailRow({ label, value }: DetailRowProps) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

interface StatusSegmentsProps {
  onChange: (value: string) => void;
  options: string[];
  value: string;
}

export function StatusSegments({ onChange, options, value }: StatusSegmentsProps) {
  return (
    <View style={styles.segments}>
      {options.map((option) => {
        const isSelected = value === option;
        return (
          <Pressable
            accessibilityLabel={`Set status to ${option}`}
            accessibilityRole="button"
            key={option}
            onPress={() => onChange(option)}
            style={({ pressed }) => [
              styles.segment,
              isSelected && styles.selectedSegment,
              pressed && styles.controlPressed
            ]}
          >
            <Text style={[styles.segmentText, isSelected && styles.selectedSegmentText]}>
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

interface ToggleRowProps {
  enabled: boolean;
  label: string;
  onPress: () => void;
}

export function ToggleRow({ enabled, label, onPress }: ToggleRowProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: enabled }}
      onPress={onPress}
      style={({ pressed }) => [styles.toggleRow, pressed && styles.controlPressed]}
    >
      <View style={[styles.checkbox, enabled && styles.checkedBox]}>
        {enabled ? <CheckGlyph /> : null}
      </View>
      <Text style={styles.toggleLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screenHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.xl
  },
  backButton: {
    alignItems: "center",
    borderRadius: radii.pill,
    height: 44,
    justifyContent: "center",
    width: 44
  },
  controlPressed: {
    opacity: 0.72
  },
  screenTitle: {
    color: colors.text,
    flex: 1,
    fontSize: 26,
    fontWeight: "900"
  },
  fieldWrap: {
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
  inputWrap: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    minHeight: 48,
    paddingHorizontal: spacing.md
  },
  multilineWrap: {
    alignItems: "flex-start",
    minHeight: 96,
    paddingTop: spacing.sm
  },
  input: {
    color: colors.text,
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    minHeight: 46,
    padding: 0
  },
  multilineInput: {
    minHeight: 84,
    textAlignVertical: "top"
  },
  trailing: {
    marginLeft: spacing.sm
  },
  detailRow: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.lg,
    justifyContent: "space-between",
    paddingVertical: spacing.md
  },
  detailLabel: {
    color: colors.textMuted,
    flex: 1,
    fontSize: 14,
    fontWeight: "700"
  },
  detailValue: {
    color: colors.text,
    flex: 1,
    fontSize: 14,
    fontWeight: "800",
    textAlign: "right"
  },
  segments: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    flexDirection: "row",
    gap: spacing.xs,
    marginBottom: spacing.lg,
    padding: spacing.xs
  },
  segment: {
    alignItems: "center",
    borderRadius: radii.sm,
    flex: 1,
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: spacing.sm
  },
  selectedSegment: {
    backgroundColor: colors.primary
  },
  segmentText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "800"
  },
  selectedSegmentText: {
    color: colors.surface
  },
  toggleRow: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.xl,
    minHeight: 58,
    paddingHorizontal: spacing.lg
  },
  checkbox: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.textMuted,
    borderRadius: radii.sm,
    borderWidth: 2,
    height: 22,
    justifyContent: "center",
    width: 22
  },
  checkedBox: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  toggleLabel: {
    color: colors.text,
    flex: 1,
    fontSize: 14,
    fontWeight: "800"
  }
});
