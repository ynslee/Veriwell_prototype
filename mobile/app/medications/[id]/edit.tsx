import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { colors, spacing } from "../../../constants/theme";
import { getMedicationById } from "../../../features/medications/mockMedications";
import { CalendarGlyph } from "../../../features/medications/components/MedicationGlyphs";
import {
  FormField,
  MedicationScreenHeader,
  ToggleRow
} from "../../../features/medications/components/MedicationForm";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function EditMedicationScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const medicationId = getParam(params.id);
  const medication = getMedicationById(medicationId);
  const [name, setName] = useState(medication?.genericName ?? "");
  const [strengthAmount, setStrengthAmount] = useState(medication?.strengthAmount ?? "");
  const [strengthUnit, setStrengthUnit] = useState(medication?.strengthUnit ?? "mg");
  const [notes, setNotes] = useState(medication?.instructions ?? "");
  const [startDate, setStartDate] = useState(medication?.startDate ?? "01.01.2026");
  const [endDate, setEndDate] = useState(medication?.endDate ?? "");
  const [remindersEnabled, setRemindersEnabled] = useState(
    medication?.remindersEnabled ?? true
  );

  if (!medication) {
    return (
      <ScreenContainer>
        <MedicationScreenHeader onBack={() => router.back()} title="Edit Medication" />
        <Text style={styles.emptyText}>This mock medication is not available.</Text>
      </ScreenContainer>
    );
  }

  const typeLabel = medication.type === "pill" ? "Tablet" : "Insulin";

  const saveMedication = () => {
    Alert.alert("Medication updated", "This mock medication has been updated for the prototype.");
  };

  return (
    <ScreenContainer>
      <MedicationScreenHeader onBack={() => router.back()} title="Edit Medication" />

      <FormField label="Medication Name *" onChangeText={setName} value={name} />
      <FormField
        editable={false}
        label="Medication Type *"
        trailing={<Text style={styles.selectArrow}>v</Text>}
        value={typeLabel}
      />

      <View style={styles.group}>
        <Text style={styles.groupTitle}>Strength *</Text>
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
            <FormField
              label="Strength Unit *"
              onChangeText={setStrengthUnit}
              trailing={<Text style={styles.selectArrow}>v</Text>}
              value={strengthUnit}
            />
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
        <PrimaryButton label="Next" onPress={saveMedication} style={styles.actionButton} />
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
  emptyText: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 22
  },
  selectArrow: {
    color: colors.textMuted,
    fontSize: 16,
    fontWeight: "900"
  },
  group: {
    marginBottom: spacing.lg
  },
  groupTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: spacing.xs
  },
  groupHelper: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
    marginBottom: spacing.md
  },
  twoColumnRow: {
    flexDirection: "row",
    gap: spacing.md
  },
  fieldHalf: {
    flex: 1
  },
  actionRow: {
    flexDirection: "row",
    gap: spacing.md
  },
  actionButton: {
    flex: 1
  }
});
