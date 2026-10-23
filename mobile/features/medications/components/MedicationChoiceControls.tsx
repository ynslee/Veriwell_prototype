import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { colors, opacity } from "../../../constants/tokens";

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
      className={`min-h-touch-compact max-w-full items-center justify-center rounded-md border px-md py-sm ${selected ? "border-2 border-primary bg-surface-muted" : "border-border bg-surface"}`}
      style={({ pressed }) => pressed ? { opacity: opacity.mock } : undefined}
    >
      <Text variant="small" weight="extrabold" tone={selected ? "primary" : "default"} constrained className="text-center">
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
      <Text variant="body" weight="extrabold">{label}</Text>
      {helper ? <Text variant="caption" weight="semibold" tone="muted" className="-mt-xs">{helper}</Text> : null}
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        onPress={onPress}
        className="min-h-touch flex-row items-center gap-sm rounded-md border border-border bg-surface-muted px-md py-sm"
        style={({ pressed }) => pressed ? { opacity: opacity.mock } : undefined}
      >
        <Text variant="body" weight="bold" constrained className="min-w-0 flex-1" style={value ? undefined : { color: colors.disabled }}>
          {value || placeholder}
        </Text>
        {trailing ? <View className="shrink-0">{trailing}</View> : null}
      </Pressable>
    </View>
  );
}
