import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

interface OptionChipProps {
  label: string;
  onPress: () => void;
  selected?: boolean;
}

export function OptionChip({ label, onPress, selected = false }: OptionChipProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={`min-h-[42px] items-center justify-center rounded-md border px-md py-sm ${selected ? "border-2 border-primary bg-surface-muted" : "border-border bg-surface"}`}
      style={({ pressed }) => pressed ? { opacity: 0.72 } : undefined}
    >
      <Text className={`text-[14px] font-extrabold ${selected ? "text-primary" : "text-text"}`}>
        {label}
      </Text>
    </Pressable>
  );
}

interface SelectableFieldProps {
  helper?: string;
  label: string;
  onPress: () => void;
  placeholder: string;
  trailing?: ReactNode;
  value?: string;
}

export function SelectableField({
  helper,
  label,
  onPress,
  placeholder,
  trailing,
  value
}: SelectableFieldProps) {
  return (
    <View className="mb-lg gap-sm">
      <Text className="text-[15px] font-extrabold text-text">{label}</Text>
      {helper ? <Text className="-mt-xs text-[12px] font-semibold leading-[17px] text-text-muted">{helper}</Text> : null}
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        onPress={onPress}
        className="min-h-[48px] flex-row items-center gap-sm rounded-md border border-border bg-surface-muted px-md"
        style={({ pressed }) => pressed ? { opacity: 0.72 } : undefined}
      >
        <Text className={`flex-1 text-[15px] font-bold ${value ? "text-text" : "text-disabled"}`}>
          {value || placeholder}
        </Text>
        {trailing ? <View>{trailing}</View> : null}
      </Pressable>
    </View>
  );
}
