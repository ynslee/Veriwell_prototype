import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { router } from "expo-router";

import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenContainer } from "../../components/ScreenContainer";
import { colors, radii, spacing } from "../../constants/theme";
import { useGlucose } from "../../features/glucose/GlucoseProvider";
import type { GlucoseContext, GlucoseUnit } from "../../types/glucose";
import { buildMeasuredAt, getCurrentTimeInput } from "../../utils/date";
import { glucoseContextLabels, glucoseContextOptions } from "../../utils/glucose";

const units: GlucoseUnit[] = ["mmol/L", "mg/dL"];

export default function AddGlucoseScreen() {
  const { addMeasurement } = useGlucose();
  const [valueInput, setValueInput] = useState("");
  const [unit, setUnit] = useState<GlucoseUnit>("mmol/L");
  const [context, setContext] = useState<GlucoseContext>("fasting");
  const [dateInput, setDateInput] = useState("Today");
  const [timeInput, setTimeInput] = useState(() => getCurrentTimeInput());
  const [error, setError] = useState<string | null>(null);

  const parsedValue = useMemo(
    () => Number(valueInput.replace(",", ".")),
    [valueInput]
  );

  const saveMeasurement = () => {
    const cleanValue = valueInput.trim();

    if (!cleanValue) {
      setError("Enter a glucose value.");
      return;
    }

    if (!Number.isFinite(parsedValue)) {
      setError("Enter a numeric glucose value.");
      return;
    }

    if (parsedValue <= 0) {
      setError("Glucose value must be greater than zero.");
      return;
    }

    if (!context) {
      setError("Choose a context.");
      return;
    }

    const measuredAt = buildMeasuredAt(dateInput, timeInput);

    if (!measuredAt) {
      setError("Use Today or YYYY-MM-DD for date, and HH:MM for time.");
      return;
    }

    addMeasurement({
      value: parsedValue,
      unit,
      context,
      measuredAt
    });

    router.replace("/today");
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.select({ ios: "padding", android: undefined })}
      style={styles.keyboardAvoidingView}
    >
      <ScreenContainer>
        <View style={styles.header}>
          <Text style={styles.title}>Blood glucose</Text>
          <Text style={styles.subtitle}>Record a manual glucose measurement.</Text>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Blood glucose value</Text>
          <TextInput
            accessibilityLabel="Blood glucose value"
            inputMode="decimal"
            keyboardType="decimal-pad"
            onChangeText={(text) => {
              setValueInput(text);
              setError(null);
            }}
            placeholder="6.4"
            placeholderTextColor={colors.disabled}
            style={styles.input}
            value={valueInput}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Unit</Text>
          <View style={styles.segmentedControl}>
            {units.map((unitOption) => {
              const isSelected = unit === unitOption;

              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  key={unitOption}
                  onPress={() => setUnit(unitOption)}
                  style={[
                    styles.segment,
                    isSelected && styles.segmentSelected
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentLabel,
                      isSelected && styles.segmentLabelSelected
                    ]}
                  >
                    {unitOption}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Context</Text>
          <View style={styles.optionGrid}>
            {glucoseContextOptions.map((contextOption) => {
              const isSelected = context === contextOption;

              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  key={contextOption}
                  onPress={() => setContext(contextOption)}
                  style={[
                    styles.optionButton,
                    isSelected && styles.optionButtonSelected
                  ]}
                >
                  <Text
                    style={[
                      styles.optionLabel,
                      isSelected && styles.optionLabelSelected
                    ]}
                  >
                    {glucoseContextLabels[contextOption]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.dateTimeRow}>
          <View style={[styles.formGroup, styles.dateTimeField]}>
            <Text style={styles.label}>Date</Text>
            <TextInput
              accessibilityLabel="Measurement date"
              autoCapitalize="none"
              onChangeText={(text) => {
                setDateInput(text);
                setError(null);
              }}
              placeholder="Today"
              placeholderTextColor={colors.disabled}
              style={styles.input}
              value={dateInput}
            />
          </View>

          <View style={[styles.formGroup, styles.dateTimeField]}>
            <Text style={styles.label}>Time</Text>
            <TextInput
              accessibilityLabel="Measurement time"
              inputMode="numeric"
              keyboardType="numbers-and-punctuation"
              onChangeText={(text) => {
                setTimeInput(text);
                setError(null);
              }}
              placeholder="14:30"
              placeholderTextColor={colors.disabled}
              style={styles.input}
              value={timeInput}
            />
          </View>
        </View>

        {error ? (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </Text>
        ) : null}

        <PrimaryButton
          accessibilityLabel="Save glucose measurement"
          label="Save measurement"
          onPress={saveMeasurement}
          style={styles.saveButton}
        />
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardAvoidingView: {
    flex: 1
  },
  header: {
    marginBottom: spacing.xl
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: 0,
    marginBottom: spacing.sm
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 16,
    lineHeight: 23
  },
  formGroup: {
    marginBottom: spacing.lg
  },
  label: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: spacing.sm
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    fontSize: 18,
    minHeight: 52,
    paddingHorizontal: spacing.lg
  },
  segmentedControl: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    flexDirection: "row",
    padding: spacing.xs
  },
  segment: {
    alignItems: "center",
    borderRadius: radii.sm,
    flex: 1,
    minHeight: 44,
    justifyContent: "center"
  },
  segmentSelected: {
    backgroundColor: colors.surface
  },
  segmentLabel: {
    color: colors.textMuted,
    fontSize: 16,
    fontWeight: "700"
  },
  segmentLabelSelected: {
    color: colors.primary
  },
  optionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  optionButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    minHeight: 46,
    justifyContent: "center",
    paddingHorizontal: spacing.md
  },
  optionButtonSelected: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.primary
  },
  optionLabel: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: "700"
  },
  optionLabelSelected: {
    color: colors.primary
  },
  dateTimeRow: {
    flexDirection: "row",
    gap: spacing.md
  },
  dateTimeField: {
    flex: 1
  },
  error: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 22,
    marginBottom: spacing.lg
  },
  saveButton: {
    marginTop: spacing.sm
  }
});
