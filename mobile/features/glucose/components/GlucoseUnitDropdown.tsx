import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { CaretDownIcon, CaretUpIcon, CheckIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, shadows, sizing } from "../../../constants/tokens";
import { useGlucoseUnitDropdown } from "../hooks/useGlucoseUnitDropdown";
import type { GlucoseUnit } from "../types";

export function GlucoseUnitDropdown({ value, onChange, disabled = false }: {
  disabled?: boolean;
  value: GlucoseUnit;
  onChange: (unit: GlucoseUnit) => void;
}) {
  const { t } = useTranslation(["glucose"]);
  const { open, options, toggle, select } = useGlucoseUnitDropdown(value, onChange);
  return (
    <View className="relative max-w-full">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("glucose:units.selectorLabel")}
        accessibilityValue={{ text: value }}
        disabled={disabled}
        accessibilityState={{ expanded: open, disabled }}
        onPress={toggle}
        className="min-h-input flex-row items-center justify-between gap-xs rounded-md border border-border bg-surface px-md py-sm"
      >
        <Text variant="small" weight="bold" constrained className="min-w-0 shrink">{value}</Text>
        {open ? <CaretUpIcon size={sizing["icon-sm"]} color={colors.textMuted} /> : <CaretDownIcon size={sizing["icon-sm"]} color={colors.textMuted} />}
      </Pressable>
      {open ? <View accessibilityRole="menu" className="absolute left-0 right-0 top-full z-30 mt-xs overflow-hidden rounded-md border border-border bg-surface" style={{ boxShadow: shadows.popover }}>
        {options.map(({ unit, selected }) => <Pressable
          key={unit}
          accessibilityRole="menuitem"
          accessibilityLabel={t("glucose:units.chooseLabel", { unit })}
          accessibilityState={{ selected }}
          onPress={() => select(unit)}
          className={`min-h-touch flex-row items-center justify-between gap-xs px-md py-sm ${selected ? "bg-surface-muted" : "bg-surface"}`}
        >
          <Text variant="small" weight={selected ? "bold" : "regular"} tone={selected ? "primary" : "default"} constrained className="min-w-0 shrink">{unit}</Text>
          {selected ? <CheckIcon size={sizing["icon-xs"]} color={colors.primary} /> : null}
        </Pressable>)}
      </View> : null}
    </View>
  );
}
