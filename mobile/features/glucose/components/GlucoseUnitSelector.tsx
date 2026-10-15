import { Pressable, Text, View } from "react-native";

import type { GlucoseUnit } from "../types";
import { useGlucoseUnits } from "../hooks/useGlucosePresentation";

export function GlucoseUnitSelector({ value, onChange }: {
  value: GlucoseUnit;
  onChange: (unit: GlucoseUnit) => void;
}) {
  const glucoseUnits = useGlucoseUnits();
  return (
    <View className="flex-row gap-sm">
      {glucoseUnits.map((unit) => (
        <Pressable
          key={unit}
          accessibilityRole="button"
          accessibilityLabel={`Use ${unit} for glucose`}
          accessibilityState={{ selected: unit === value }}
          onPress={() => onChange(unit)}
          className={`min-h-[48px] flex-1 items-center justify-center rounded-md border ${unit === value ? "border-primary bg-primary" : "border-border"}`}
        >
          <Text className={`text-[16px] font-bold ${unit === value ? "text-surface" : "text-text"}`}>{unit}</Text>
        </Pressable>
      ))}
    </View>
  );
}
