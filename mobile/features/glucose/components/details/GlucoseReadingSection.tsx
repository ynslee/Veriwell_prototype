import { FormTextInput } from "../../../../components/FormTextInput";
import { useTranslation } from "react-i18next";
import type { Ref } from "react";
import { View, type ViewInstance } from "react-native";

import { Text } from "../../../../components/ui/Text";
import { colors, fontScaling, fontWeights, typography } from "../../../../constants/tokens";
import type { GlucoseUnit } from "../../types";
import { useGlucoseReadingFocus } from "../../hooks/useGlucoseReadingFocus";
import { GlucoseUnitDropdown } from "../GlucoseUnitDropdown";

interface GlucoseReadingSectionProps {
  readOnly?: boolean;
  value: string;
  unit: GlucoseUnit;
  equivalentText: string;
  error?: string;
  fieldRef: Ref<ViewInstance>;
  onChangeValue: (value: string) => void;
  onChangeUnit: (unit: GlucoseUnit) => void;
  onBlur: () => void;
}

export function GlucoseReadingSection({ readOnly = false, value, unit, equivalentText, error, fieldRef, onChangeValue, onChangeUnit, onBlur }: GlucoseReadingSectionProps) {
  const { t } = useTranslation(["glucose"]);
  const { inputRef, onFocus, onBlur: handleBlur } = useGlucoseReadingFocus(onBlur, !readOnly);
  return (
    <View ref={fieldRef} collapsable={false} className="z-20 mb-lg rounded-dialog border border-border bg-surface px-lg py-xl">
      <Text variant="caption" weight="bold" tone="muted" className="text-center">{t("glucose:entry.valueLabel")}</Text>
      <FormTextInput
        ref={inputRef}
        autoFocus={!readOnly}
        editable={!readOnly}
        accessibilityLabel={t("glucose:entry.valueLabel")}
        accessibilityHint={readOnly ? undefined : t("glucose:entry.valueEditHint")}
        keyboardType={unit === "mg/dL" ? "number-pad" : "decimal-pad"}
        inputMode={unit === "mg/dL" ? "numeric" : "decimal"}
        showSoftInputOnFocus
        selectionColor={colors.primary}
        cursorColor={colors.primary}
        underlineColorAndroid="transparent"
        onChangeText={readOnly ? undefined : onChangeValue}
        onFocus={readOnly ? undefined : onFocus}
        onBlur={handleBlur}
        allowFontScaling
        maxFontSizeMultiplier={fontScaling.constrainedMax}
        className="min-h-input py-md text-center text-text web:outline-none"
        style={readingInputStyle}
        value={value}
      />
      <View
        pointerEvents="none"
        className="mb-md w-1/2 self-center border-b-2"
        style={{ borderBottomColor: readOnly ? "transparent" : error ? colors.danger : colors.primary }}
      />
      {error ? <Text accessibilityLiveRegion="polite" variant="caption" weight="bold" tone="danger" className="mb-md text-center">{error}</Text> : null}
      <View className="z-30 max-w-full self-center">
        <GlucoseUnitDropdown value={unit} onChange={onChangeUnit} disabled={readOnly} />
      </View>
      <Text accessibilityLabel={t("glucose:details.equivalentLabel")} variant="caption" tone="muted" className="mt-sm text-center">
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
