import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { Text } from "../../../components/ui/Text";

import type { GlucoseUnit } from "../types";
import { useGlucoseUnits } from "../hooks/useGlucosePresentation";

export function GlucoseUnitSelector({ value, onChange }: {
  value: GlucoseUnit;
  onChange: (unit: GlucoseUnit) => void;
}) {
  const { t } = useTranslation(["glucose"]);
  const glucoseUnits = useGlucoseUnits();
  return (
    <View className="flex-row flex-wrap gap-sm">
      {glucoseUnits.map((unit) => (
        <Pressable
          key={unit}
          accessibilityRole="button"
          accessibilityLabel={t("glucose:units.chooseLabel", { unit })}
          accessibilityState={{ selected: unit === value }}
          onPress={() => onChange(unit)}
          className={`min-h-touch min-w-0 flex-1 items-center justify-center rounded-md border px-sm py-sm ${unit === value ? "border-primary bg-primary" : "border-border"}`}
        >
          <Text variant="body-lg" weight="bold" tone={unit === value ? "inverse" : "default"} constrained className="text-center">{unit}</Text>
        </Pressable>
      ))}
    </View>
  );
}
