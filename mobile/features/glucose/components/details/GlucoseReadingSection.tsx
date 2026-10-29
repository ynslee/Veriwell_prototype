import { useEffect, useRef, useState, type Ref } from "react";
import { Platform, TextInput, View, type TextInputInstance, type ViewInstance } from "react-native";
import { useNavigation } from "expo-router";
import type { NativeStackNavigationProp } from "expo-router/native-stack";

import { Text } from "../../../../components/ui/Text";
import { colors, fontScaling, fontWeights, typography } from "../../../../constants/tokens";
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
  const [isEditing, setIsEditing] = useState(false);
  const inputRef = useRef<TextInputInstance>(null);
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, object | undefined>>>();

  useEffect(() => {
    if (Platform.OS === "web") return;

    const focusReading = () => {
      if (navigation.isFocused()) inputRef.current?.focus();
    };
    // Native screens can finish mounting before their opening transition ends.
    const unsubscribe = navigation.addListener("transitionEnd", ({ data }) => {
      if (!data.closing) focusReading();
    });
    // Also covers screens opened without an animated transition.
    const frame = requestAnimationFrame(focusReading);
    return () => {
      cancelAnimationFrame(frame);
      unsubscribe();
    };
  }, [navigation]);

  return (
    <View ref={fieldRef} collapsable={false} className="z-20 mb-lg rounded-dialog border border-border bg-surface px-lg py-xl">
      <Text variant="caption" weight="bold" tone="muted" className="text-center">Blood glucose value</Text>
      <TextInput
        ref={inputRef}
        autoFocus
        accessibilityLabel="Blood glucose value"
        accessibilityHint="Tap to edit your glucose reading"
        keyboardType={unit === "mg/dL" ? "number-pad" : "decimal-pad"}
        inputMode={unit === "mg/dL" ? "numeric" : "decimal"}
        showSoftInputOnFocus
        selectionColor={colors.primary}
        cursorColor={colors.primary}
        underlineColorAndroid="transparent"
        onChangeText={onChangeValue}
        onFocus={() => setIsEditing(true)}
        onBlur={() => {
          setIsEditing(false);
          onBlur();
        }}
        allowFontScaling
        maxFontSizeMultiplier={fontScaling.constrainedMax}
        className="min-h-input py-md text-center text-text web:outline-none"
        style={readingInputStyle}
        value={value}
      />
      <View
        pointerEvents="none"
        className="mb-md w-1/2 self-center border-b-2"
        style={{ borderBottomColor: isEditing ? (error ? colors.danger : colors.primary) : "transparent" }}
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
