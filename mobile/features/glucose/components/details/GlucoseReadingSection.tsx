import type { ViewInstance } from "react-native";
import type { Ref } from "react";
import { TextInput, View } from "react-native";

import { Text } from "../../../../components/ui/Text";
import { fontScaling, fontWeights, typography } from "../../../../constants/tokens";
import type { GlucoseUnit } from "../../types";
import { GlucoseUnitDropdown } from "../GlucoseUnitDropdown";

interface GlucoseReadingSectionProps {
  value: string;
  unit: GlucoseUnit;
  equivalentText: string;
  error?: string;
  fieldRef: Ref<ViewInstance>;
  onChangeValue: (value: string) => void;
  onChangeUnit: (unit: GlucoseUnit) => void;
  onBlur: () => void;
}

export function GlucoseReadingSection({ value, unit, equivalentText, error, fieldRef, onChangeValue, onChangeUnit, onBlur }: GlucoseReadingSectionProps) {
  return (
    <View ref={fieldRef} collapsable={false} className="z-20 mb-lg rounded-dialog border border-border bg-surface px-lg py-xl">
      <Text variant="caption" weight="bold" tone="muted" className="text-center">Blood glucose value</Text>
      <TextInput
        accessibilityLabel="Blood glucose value"
        keyboardType={unit === "mg/dL" ? "number-pad" : "decimal-pad"}
        inputMode={unit === "mg/dL" ? "numeric" : "decimal"}
        onChangeText={onChangeValue}
        onBlur={onBlur}
        allowFontScaling
        maxFontSizeMultiplier={fontScaling.constrainedMax}
        className="min-h-input py-md text-center text-text"
        style={readingInputStyle}
        value={value}
      />
      {error ? <Text accessibilityLiveRegion="polite" variant="caption" weight="bold" tone="danger" className="mb-md text-center">{error}</Text> : null}
      <View className="z-30 max-w-full self-center">
        <GlucoseUnitDropdown value={unit} onChange={onChangeUnit} />
      </View>
      <Text accessibilityLabel="Equivalent glucose value" variant="caption" tone="muted" className="mt-sm text-center">
        {equivalentText}
      </Text>
    </View>
  );
}

// The reading's line box plus token padding replaces a fixed input height.
const readingInputStyle = {
  fontSize: typography.reading.size,
  lineHeight: typography.reading.lineHeight,
  fontWeight: fontWeights[typography.reading.weight]
};
