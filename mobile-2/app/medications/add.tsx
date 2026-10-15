import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenContainer } from "../../components/ScreenContainer";
import { colors, spacing } from "../../constants/theme";
import { CalendarGlyph, SearchGlyph } from "../../features/medications/components/MedicationGlyphs";
import {
  FormField,
  MedicationScreenHeader,
  ToggleRow
} from "../../features/medications/components/MedicationForm";
import {
  OptionChip,
  SelectableField
} from "../../features/medications/components/MedicationFlowControls";

const medicationTypes = ["Tablet", "Capsule", "Liquid", "Injection", "Topical", "Other"];
const strengthUnits = ["mg", "g", "ml", "mcg", "units"];

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function AddMedicationScreen() {
  const params = useLocalSearchParams<{ medicationName?: string | string[] }>();
  const name = getParam(params.medicationName) ?? "";
  const [type, setType] = useState("Tablet");
  const [strengthAmount, setStrengthAmount] = useState("");
  const [strengthUnit, setStrengthUnit] = useState("mg");
  const [notes, setNotes] = useState("");
  const [startDate, setStartDate] = useState("01.01.2026");
  const [endDate, setEndDate] = useState("");
  const [remindersEnabled, setRemindersEnabled] = useState(true);

  const openSearch = () => {
    const query = name ? `?query=${encodeURIComponent(name)}` : "";
    router.push(`/medications/search${query}`);
  };

  const goToSchedule = () => {
    const medicationName = name || "New medication";
    router.push(
      `/medications/schedule?mode=add&name=${encodeURIComponent(medicationName)}&type=${encodeURIComponent(type)}&strength=${encodeURIComponent(strengthAmount || "500")}&unit=${encodeURIComponent(strengthUnit)}`
    );
  };

  return (
    <ScreenContainer>
      <MedicationScreenHeader onBack={() => router.back()} title="Add Medication" />

      <SelectableField
        label="Medication Name *"
        onPress={openSearch}
        placeholder="Search medication name"
        trailing={<SearchGlyph />}
        value={name}
      />

      <Text style={styles.groupLabel}>Medication Type *</Text>
      <View style={styles.optionGrid}>
        {medicationTypes.map((medicationType) => (
          <OptionChip
            key={medicationType}
            label={medicationType}
            onPress={() => setType(medicationType)}
            selected={type === medicationType}
          />
        ))}
      </View>

      <View style={styles.group}>
        <Text style={styles.groupLabel}>Strength *</Text>
        <Text style={styles.groupHelper}>
          The strength of each tablet/dose (e.g. Metformin 500mg)
        </Text>
        <View style={styles.twoColumnRow}>
          <View style={styles.fieldHalf}>
            <FormField
              label="Strength Amount *"
              onChangeText={setStrengthAmount}
              placeholder="Select amount"
              value={strengthAmount}
            />
          </View>
          <View style={styles.fieldHalf}>
            <Text style={styles.inlineLabel}>Strength Unit *</Text>
            <View style={styles.unitWrap}>
              {strengthUnits.map((unit) => (
                <OptionChip
                  key={unit}
                  label={unit}
                  onPress={() => setStrengthUnit(unit)}
                  selected={strengthUnit === unit}
                />
              ))}
            </View>
          </View>
        </View>
      </View>

      <FormField
        label="Instructions / Notes"
        multiline
        onChangeText={setNotes}
        placeholder="ex) Take with food, avoid alcohol, etc."
        value={notes}
      />

      <View style={styles.twoColumnRow}>
        <View style={styles.fieldHalf}>
          <FormField
            label="Start Date *"
            onChangeText={setStartDate}
            trailing={<CalendarGlyph />}
            value={startDate}
          />
        </View>
        <View style={styles.fieldHalf}>
          <FormField
            label="End Date (Optional)"
            onChangeText={setEndDate}
            placeholder="dd.mm.yyyy"
            trailing={<CalendarGlyph />}
            value={endDate}
          />
        </View>
      </View>

      <ToggleRow
        enabled={remindersEnabled}
        label="Enable reminders for this medication"
        onPress={() => setRemindersEnabled((current) => !current)}
      />

      <View style={styles.actionRow}>
        <PrimaryButton label="Next" onPress={goToSchedule} style={styles.actionButton} />
        <PrimaryButton
          label="Cancel"
          onPress={() => router.back()}
          style={styles.actionButton}
          variant="secondary"
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  group: {
    marginBottom: spacing.lg
  },
  groupLabel: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: spacing.sm
  },
  groupHelper: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
    marginBottom: spacing.md
  },
  optionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.lg
  },
  twoColumnRow: {
    flexDirection: "row",
    gap: spacing.md
  },
  fieldHalf: {
    flex: 1
  },
  inlineLabel: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: spacing.sm
  },
  unitWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  actionRow: {
    flexDirection: "row",
    gap: spacing.md
  },
  actionButton: {
    flex: 1
  }
});
