import { useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";

import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { colors } from "../../../constants/theme";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";
import type { GlucoseContext, GlucoseUnit } from "../types";

interface GlucoseDetailsScreenProps {
  measurementId?: string;
}

export function GlucoseDetailsScreen({ measurementId }: GlucoseDetailsScreenProps) {
  const router = useGlucoseNavigation();
  const { measurements, updateMeasurement, deleteMeasurement } = useGlucose();
  const measurement = measurements.find((item) => item.id === measurementId);
  const { buildMeasuredAt, formatGlucose, formatMeasurementValue, glucoseContextLabels, glucoseContextOptions } = useGlucoseView();
  const [valueInput, setValueInput] = useState(
    measurement ? formatMeasurementValue(measurement, measurement.unit) : ""
  );
  const [unit, setUnit] = useState<GlucoseUnit>(measurement?.unit ?? "mmol/L");
  const [context, setContext] = useState<GlucoseContext>(measurement?.context ?? "fasting");
  const [dateInput, setDateInput] = useState(measurement?.measuredAt.slice(0, 10) ?? "");
  const [timeInput, setTimeInput] = useState(measurement?.measuredAt.slice(11, 16) ?? "");
  const [error, setError] = useState<string | null>(null);

  if (!measurement) {
    return (
      <ScreenContainer>
        <Text className="mb-lg text-[24px] font-black text-text">Glucose reading</Text>
        <Text className="text-base leading-[23px] text-text-muted">This reading is no longer available.</Text>
      </ScreenContainer>
    );
  }

  const saveChanges = () => {
    const value = Number(valueInput.replace(",", "."));
    const measuredAt = buildMeasuredAt(dateInput, timeInput);

    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a glucose value greater than zero.");
      return;
    }
    if (!measuredAt) {
      setError("Use YYYY-MM-DD for date and HH:MM for time.");
      return;
    }

    updateMeasurement(measurement.id, { value, unit, context, measuredAt });
    router.back();
  };

  const confirmDelete = () => {
    Alert.alert("Delete glucose reading", "This reading will be removed from the local history.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteMeasurement(measurement.id);
          router.back();
        }
      }
    ]);
  };

  return (
    <ScreenContainer>
      <Text className="mb-sm text-[30px] font-black text-text">Glucose reading</Text>
      <Text className="mb-xl text-base leading-[23px] text-text-muted">Edit or delete this manual measurement.</Text>

      <View className="mb-lg">
        <Text className="mb-sm text-base font-bold text-text">Blood glucose value</Text>
        <TextInput
          accessibilityLabel="Blood glucose value"
          keyboardType="decimal-pad"
          onChangeText={setValueInput}
          className="min-h-[52px] rounded-md border border-border bg-surface px-lg text-[18px] text-text"
          value={valueInput}
        />
      </View>

      <View className="mb-lg">
        <Text className="mb-sm text-base font-bold text-text">Unit</Text>
        <View className="flex-row gap-sm">
          {(["mmol/L", "mg/dL"] as GlucoseUnit[]).map((option) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: unit === option }}
              key={option}
              onPress={() => {
                const currentValue = Number(valueInput.replace(",", "."));
                if (Number.isFinite(currentValue) && currentValue > 0 && option !== unit) {
                  const source = unit === "mg/dL" ? currentValue / 18 : currentValue * 18;
                  setValueInput(formatGlucose(source, option));
                }
                setUnit(option);
              }}
              className={`min-h-[46px] justify-center rounded-md border px-lg ${unit === option ? "border-primary bg-surface-muted" : "border-border bg-surface"}`}
            >
              <Text className={`text-[15px] font-bold ${unit === option ? "text-primary" : "text-text-muted"}`}>{option}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View className="mb-lg">
        <Text className="mb-sm text-base font-bold text-text">Context</Text>
        <View className="flex-row flex-wrap gap-sm">
          {glucoseContextOptions.map((option) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: context === option }}
              key={option}
              onPress={() => setContext(option)}
              className={`min-h-[46px] justify-center rounded-md border px-md ${context === option ? "border-primary bg-surface-muted" : "border-border bg-surface"}`}
            >
              <Text className={`text-[15px] font-bold ${context === option ? "text-primary" : "text-text-muted"}`}>
                {glucoseContextLabels[option]}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View className="mb-lg flex-row gap-md">
        <View className="flex-1">
          <Text className="mb-sm text-base font-bold text-text">Date</Text>
          <TextInput
            accessibilityLabel="Measurement date"
            onChangeText={setDateInput}
            className="min-h-[52px] rounded-md border border-border bg-surface px-lg text-[18px] text-text"
            value={dateInput}
          />
        </View>
        <View className="flex-1">
          <Text className="mb-sm text-base font-bold text-text">Time</Text>
          <TextInput
            accessibilityLabel="Measurement time"
            onChangeText={setTimeInput}
            className="min-h-[52px] rounded-md border border-border bg-surface px-lg text-[18px] text-text"
            value={timeInput}
          />
        </View>
      </View>

      {error ? <Text accessibilityLiveRegion="polite" className="mb-lg text-[15px] font-bold text-danger">{error}</Text> : null}
      <PrimaryButton accessibilityLabel="Save glucose changes" label="Save changes" onPress={saveChanges} />
      <Pressable accessibilityRole="button" onPress={confirmDelete} className="mt-md min-h-[52px] items-center justify-center rounded-md border border-danger bg-surface">
        <Text style={{ color: colors.danger }} className="text-[17px] font-extrabold">Delete reading</Text>
      </Pressable>
    </ScreenContainer>
  );
}
