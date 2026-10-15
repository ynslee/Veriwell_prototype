import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing } from "../../../constants/theme";
import type { GlucoseUnit } from "../types";
import { useGlucoseUnits } from "../hooks/useGlucosePresentation";

export function GlucoseUnitSelector({ value, onChange }: {
  value: GlucoseUnit;
  onChange: (unit: GlucoseUnit) => void;
}) {
  const glucoseUnits = useGlucoseUnits();
  return (
    <View style={styles.row}>
      {glucoseUnits.map((unit) => (
        <Pressable
          key={unit}
          accessibilityRole="button"
          accessibilityLabel={`Use ${unit} for glucose`}
          accessibilityState={{ selected: unit === value }}
          onPress={() => onChange(unit)}
          style={[styles.option, unit === value && styles.selected]}
        >
          <Text style={[styles.label, unit === value && styles.selectedLabel]}>{unit}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.sm },
  option: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  label: { color: colors.text, fontSize: 16, fontWeight: "700" },
  selectedLabel: { color: colors.surface }
});
