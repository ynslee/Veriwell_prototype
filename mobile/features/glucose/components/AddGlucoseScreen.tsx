import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View
} from "react-native";

import { GlucoseUnitSelector } from "./GlucoseUnitSelector";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { colors } from "../../../constants/theme";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";
import type { GlucoseContext, GlucoseUnit } from "../types";

export function AddGlucoseScreen() {
  const { addMeasurement, preferredUnit: unit, setPreferredUnit, preferenceError } = useGlucose();
  const router = useGlucoseNavigation();
  const { buildMeasuredAt, convertGlucose, formatGlucose, getCurrentTimeInput, glucoseContextLabels, glucoseContextOptions } = useGlucoseView();
  const [valueInput, setValueInput] = useState("");
  const [context, setContext] = useState<GlucoseContext>("fasting");
  const [dateInput, setDateInput] = useState("Today");
  const [timeInput, setTimeInput] = useState(() => getCurrentTimeInput());
  const [error, setError] = useState<string | null>(null);

  const parsedValue = useMemo(
    () => Number(valueInput.replace(",", ".")),
    [valueInput]
  );

  const changeUnit = (nextUnit: GlucoseUnit) => {
    if (nextUnit !== unit && valueInput.trim() && Number.isFinite(parsedValue) && parsedValue > 0) {
      setValueInput(formatGlucose(convertGlucose(parsedValue, unit, nextUnit), nextUnit));
    }
    setPreferredUnit(nextUnit);
    setError(null);
  };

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
      className="flex-1"
    >
      <ScreenContainer>
        <View className="mb-xl">
          <Text className="mb-sm text-[30px] font-extrabold text-text">Blood glucose</Text>
          <Text className="text-base leading-[23px] text-text-muted">Record a manual glucose measurement.</Text>
        </View>

        <View className="mb-lg">
          <Text className="mb-sm text-base font-bold text-text">Blood glucose value</Text>
          <TextInput
            accessibilityLabel="Blood glucose value"
            inputMode="decimal"
            keyboardType="decimal-pad"
            onChangeText={(text) => {
              setValueInput(text);
              setError(null);
            }}
            placeholder={unit === "mmol/L" ? "6.4" : "115"}
            placeholderTextColor={colors.disabled}
            className="min-h-[52px] rounded-md border border-border bg-surface px-lg text-[18px] text-text"
            value={valueInput}
          />
        </View>

        <View className="mb-lg">
          <Text className="mb-sm text-base font-bold text-text">Unit</Text>
          <GlucoseUnitSelector value={unit} onChange={changeUnit} />
          <Text className="text-base leading-[23px] text-text-muted">Also sets your preferred display unit.</Text>
          {preferenceError ? <Text accessibilityLiveRegion="polite" className="mb-lg text-[15px] font-bold leading-[22px] text-danger">{preferenceError}</Text> : null}
        </View>

        <View className="mb-lg">
          <Text className="mb-sm text-base font-bold text-text">Context</Text>
          <View className="flex-row flex-wrap gap-sm">
            {glucoseContextOptions.map((contextOption) => {
              const isSelected = context === contextOption;

              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  key={contextOption}
                  onPress={() => setContext(contextOption)}
                  className={`min-h-[46px] justify-center rounded-md border px-md ${isSelected ? "border-primary bg-surface-muted" : "border-border bg-surface"}`}
                >
                  <Text
                    className={`text-[15px] font-bold ${isSelected ? "text-primary" : "text-text-muted"}`}
                  >
                    {glucoseContextLabels[contextOption]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View className="flex-row gap-md">
          <View className="flex-1 mb-lg">
            <Text className="mb-sm text-base font-bold text-text">Date</Text>
            <TextInput
              accessibilityLabel="Measurement date"
              autoCapitalize="none"
              onChangeText={(text) => {
                setDateInput(text);
                setError(null);
              }}
              placeholder="Today"
              placeholderTextColor={colors.disabled}
              className="min-h-[52px] rounded-md border border-border bg-surface px-lg text-[18px] text-text"
              value={dateInput}
            />
          </View>

          <View className="flex-1 mb-lg">
            <Text className="mb-sm text-base font-bold text-text">Time</Text>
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
              className="min-h-[52px] rounded-md border border-border bg-surface px-lg text-[18px] text-text"
              value={timeInput}
            />
          </View>
        </View>

        {error ? (
          <Text accessibilityLiveRegion="polite" className="mb-lg text-[15px] font-bold leading-[22px] text-danger">
            {error}
          </Text>
        ) : null}

        <PrimaryButton
          accessibilityLabel="Save glucose measurement"
          label="Save measurement"
          onPress={saveMeasurement}
          className="mt-sm"
        />
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}
