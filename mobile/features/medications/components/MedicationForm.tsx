import { FormTextInput } from "../../../components/FormTextInput";
import { useTranslation } from "react-i18next";
import { medicationStatusKeys } from "../constants";
import { useState } from "react";
import { ClockIcon } from "phosphor-react-native";
import { ClockPicker } from "../../../components/ClockPicker";
import { TimeInput } from "../../../components/TimeInput";
import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type TextInputProps
} from "react-native";

import { Text } from "../../../components/ui/Text";
import { colors, fontScaling, fontWeights, opacity, sizing, typography } from "../../../constants/tokens";

import { BackGlyph, CheckGlyph } from "./MedicationGlyphs";

interface MedicationScreenHeaderProps {
  onBack: () => void;
  title: string;
}

export function MedicationScreenHeader({ onBack, title }: MedicationScreenHeaderProps) {
  const { t } = useTranslation(["medications"]);
  return (
    <View className="mb-xl flex-row items-center gap-sm">
      <Pressable
        accessibilityLabel={t("medications:form.backLabel")}
        accessibilityRole="button"
        onPress={onBack}
        className="size-touch-compact shrink-0 items-center justify-center rounded-full"
        style={({ pressed }) => pressed ? { opacity: opacity.mock } : undefined}
      >
        <BackGlyph />
      </Pressable>
      <Text variant="page-title" weight="black" className="min-w-0 flex-1">{title}</Text>
    </View>
  );
}

interface FormFieldProps extends TextInputProps {
  time?: boolean;
  helper?: string;
  error?: string;
  label: string;
  trailing?: ReactNode;
}

export function FormField({ helper, error, label, time = false, multiline, style, trailing,
  allowFontScaling = true, maxFontSizeMultiplier = fontScaling.constrainedMax, ...props }: FormFieldProps) {
  const { t } = useTranslation(["medications"]);
  const [clockOpen, setClockOpen] = useState(false);
  const Input = time ? TimeInput : FormTextInput;
  return (
    <View className="mb-lg gap-sm">
      <Text variant="body" weight="extrabold">{label}</Text>
      {helper ? <Text variant="caption" weight="semibold" tone="muted" className="-mt-xs">{helper}</Text> : null}
      <View className={`flex-row rounded-md border border-border bg-surface-muted ${time ? "px-sm" : "px-md"} ${multiline ? "items-start" : "items-center"}`} style={{ borderWidth: StyleSheet.hairlineWidth }}>
        <Input
          accessibilityLabel={label}
          aria-invalid={Boolean(error)}
          allowFontScaling={allowFontScaling}
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          className={`min-w-0 flex-1 px-0 py-sm text-text ${multiline ? "min-h-notes-min" : "min-h-input"}`}
          multiline={multiline}
          placeholderTextColor={colors.disabled}
          style={[{ fontSize: typography.body.size, lineHeight: typography.body.lineHeight, fontWeight: fontWeights.bold }, multiline && { textAlignVertical: "top" }, style]}
          {...props}
        />
        {time && props.editable !== false ? <Pressable accessibilityRole="button" accessibilityLabel={t("medications:form.openClockLabel", { label })} onPress={() => setClockOpen(true)} className="size-touch-compact shrink-0 items-center justify-center"><ClockIcon size={sizing["icon-sm"]} color={colors.primary} /></Pressable> : null}
        {trailing ? <View className="ml-sm shrink-0">{trailing}</View> : null}
      </View>
      {error ? <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">{error}</Text> : null}
      {clockOpen ? <ClockPicker value={props.value ?? ""} onSelect={(value) => props.onChangeText?.(value)} onClose={() => setClockOpen(false)} /> : null}
    </View>
  );
}

interface DetailRowProps {
  label: string;
  value: string;
}

export function DetailRow({ label, value }: DetailRowProps) {
  return (
    <View className="flex-row flex-wrap justify-between gap-lg border-t border-border py-md" style={{ borderTopWidth: StyleSheet.hairlineWidth }}>
      <Text variant="small" weight="bold" tone="muted" className="min-w-0 flex-1 basis-1/3">{label}</Text>
      <Text variant="small" weight="extrabold" className="min-w-0 flex-1 basis-1/3 text-right">{value}</Text>
    </View>
  );
}

interface StatusSegmentsProps {
  onChange: (value: string) => void;
  options: (keyof typeof medicationStatusKeys)[];
  value: string;
}

export function StatusSegments({ onChange, options, value }: StatusSegmentsProps) {
  const { t } = useTranslation(["medications"]);
  return (
    <View className="mb-lg flex-row flex-wrap gap-xs rounded-md bg-surface-muted p-xs">
      {options.map((option) => {
        const isSelected = value === option;
        return (
          <Pressable
            accessibilityLabel={t(medicationStatusKeys[option].actionKey)}
            accessibilityRole="button"
            key={t(medicationStatusKeys[option].labelKey)}
            onPress={() => onChange(option)}
            className={`min-h-touch-compact min-w-0 flex-1 basis-1/4 items-center justify-center rounded-sm px-sm py-sm ${isSelected ? "bg-primary" : ""}`}
            style={({ pressed }) => pressed ? { opacity: opacity.mock } : undefined}
          >
            <Text variant="small" weight="extrabold" tone={isSelected ? "inverse" : "muted"} constrained className="text-center">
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
      className="mb-xl min-h-button flex-row items-center gap-md rounded-md border border-border bg-surface-muted px-lg py-md"
      style={({ pressed }) => [
        { borderWidth: StyleSheet.hairlineWidth },
        pressed && { opacity: opacity.mock }
      ]}
    >
      <View className={`size-icon-md shrink-0 items-center justify-center rounded-sm border-2 ${enabled ? "border-primary bg-primary" : "border-text-muted bg-surface"}`}>
        {enabled ? <CheckGlyph /> : null}
      </View>
      <Text variant="small" weight="extrabold" className="min-w-0 flex-1">{label}</Text>
    </Pressable>
  );
}
