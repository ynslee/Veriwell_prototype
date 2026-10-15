import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps
} from "react-native";

import { colors } from "../../../constants/theme";

import { BackGlyph, CheckGlyph } from "./MedicationGlyphs";

interface MedicationScreenHeaderProps {
  onBack: () => void;
  title: string;
}

export function MedicationScreenHeader({ onBack, title }: MedicationScreenHeaderProps) {
  return (
    <View className="mb-xl flex-row items-center gap-sm">
      <Pressable
        accessibilityLabel="Go back"
        accessibilityRole="button"
        onPress={onBack}
        className="h-[44px] w-[44px] items-center justify-center rounded-pill"
        style={({ pressed }) => pressed ? { opacity: 0.72 } : undefined}
      >
        <BackGlyph />
      </Pressable>
      <Text className="flex-1 text-[26px] font-black text-text">{title}</Text>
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
    <View className="mb-lg gap-sm">
      <Text className="text-[15px] font-extrabold text-text">{label}</Text>
      {helper ? <Text className="-mt-xs text-[12px] font-semibold leading-[17px] text-text-muted">{helper}</Text> : null}
      <View className={`min-h-[48px] flex-row items-center rounded-md border border-border bg-surface-muted px-md ${multiline ? "items-start min-h-[96px] pt-sm" : ""}`} style={{ borderWidth: StyleSheet.hairlineWidth }}>
        <TextInput
          className={`min-h-[46px] flex-1 p-0 text-[15px] font-bold text-text ${multiline ? "min-h-[84px]" : ""}`}
          multiline={multiline}
          placeholderTextColor={colors.disabled}
          style={[multiline && { textAlignVertical: "top" }, style]}
          {...props}
        />
        {trailing ? <View className="ml-sm">{trailing}</View> : null}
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
    <View className="flex-row justify-between gap-lg border-t border-border py-md" style={{ borderTopWidth: StyleSheet.hairlineWidth }}>
      <Text className="flex-1 text-[14px] font-bold text-text-muted">{label}</Text>
      <Text className="flex-1 text-right text-[14px] font-extrabold text-text">{value}</Text>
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
    <View className="mb-lg flex-row gap-xs rounded-md bg-surface-muted p-xs">
      {options.map((option) => {
        const isSelected = value === option;
        return (
          <Pressable
            accessibilityLabel={`Set status to ${option}`}
            accessibilityRole="button"
            key={option}
            onPress={() => onChange(option)}
            className={`min-h-[42px] flex-1 items-center justify-center rounded-sm px-sm ${isSelected ? "bg-primary" : ""}`}
            style={({ pressed }) => pressed ? { opacity: 0.72 } : undefined}
          >
            <Text className={`text-[14px] font-extrabold ${isSelected ? "text-surface" : "text-text-muted"}`}>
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
      className="mb-xl min-h-[58px] flex-row items-center gap-md rounded-md border border-border bg-surface-muted px-lg"
      style={({ pressed }) => [
        { borderWidth: StyleSheet.hairlineWidth },
        pressed && { opacity: 0.72 }
      ]}
    >
      <View className={`h-[22px] w-[22px] items-center justify-center rounded-sm border-2 ${enabled ? "border-primary bg-primary" : "border-text-muted bg-surface"}`}>
        {enabled ? <CheckGlyph /> : null}
      </View>
      <Text className="flex-1 text-[14px] font-extrabold text-text">{label}</Text>
    </Pressable>
  );
}
