import { Pressable, Text, View } from "react-native";
import { CaretDownIcon, CaretUpIcon, CheckIcon } from "phosphor-react-native";

import { colors } from "../../../constants/theme";
import { useGlucoseUnitDropdown } from "../hooks/useGlucoseUnitDropdown";
import type { GlucoseUnit } from "../types";

export function GlucoseUnitDropdown({ value, onChange }: {
  value: GlucoseUnit;
  onChange: (unit: GlucoseUnit) => void;
}) {
  const { open, options, toggle, select } = useGlucoseUnitDropdown(value, onChange);
  return (
    <View className="relative">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Glucose unit"
        accessibilityValue={{ text: value }}
        accessibilityState={{ expanded: open }}
        onPress={toggle}
        className="min-h-[52px] flex-row items-center justify-between gap-xs rounded-md border border-border bg-surface px-md"
      >
        <Text className="text-base font-bold text-text">{value}</Text>
        {open ? <CaretUpIcon size={18} color={colors.textMuted} /> : <CaretDownIcon size={18} color={colors.textMuted} />}
      </Pressable>
      {open ? <View accessibilityRole="menu" className="absolute left-0 right-0 top-[56px] z-30 overflow-hidden rounded-md border border-border bg-surface" style={{ boxShadow: "0px 4px 12px rgba(16, 24, 40, 0.12)" }}>
        {options.map(({ unit, selected }) => <Pressable
          key={unit}
          accessibilityRole="menuitem"
          accessibilityLabel={`Use ${unit} for glucose`}
          accessibilityState={{ selected }}
          onPress={() => select(unit)}
          className={`min-h-[48px] flex-row items-center justify-between gap-xs px-md ${selected ? "bg-surface-muted" : "bg-surface"}`}
        >
          <Text className={`text-base ${selected ? "font-bold text-primary" : "text-text"}`}>{unit}</Text>
          {selected ? <CheckIcon size={16} color={colors.primary} /> : null}
        </Pressable>)}
      </View> : null}
    </View>
  );
}
