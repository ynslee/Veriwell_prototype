import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { colors, radii, spacing } from "../../../constants/theme";
import {
  getMedicationById,
  getTodayDosesForMedication
} from "../../../features/medications/mockMedications";
import { MedicationIcon } from "../../../features/medications/components/MedicationGlyphs";
import {
  FormField,
  MedicationScreenHeader,
  StatusSegments
} from "../../../features/medications/components/MedicationForm";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function LogMedicationScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const medicationId = getParam(params.id);
  const medication = getMedicationById(medicationId);
  const [status, setStatus] = useState("Taken");
  const [actualTime, setActualTime] = useState("9:24 PM");
  const [notes, setNotes] = useState("");
  const [symptoms, setSymptoms] = useState("");

  const scheduledDose = useMemo(() => {
    if (!medication) {
      return undefined;
    }

    return (
      getTodayDosesForMedication(medication.id).find((dose) => dose.status === "scheduled") ??
      getTodayDosesForMedication(medication.id)[0]
    );
  }, [medication]);

  if (!medication) {
    return (
      <ScreenContainer>
        <MedicationScreenHeader onBack={() => router.back()} title="Log Medication" />
        <SectionCard title="Medication not found">
          <Text style={styles.emptyText}>This mock medication is not available.</Text>
        </SectionCard>
      </ScreenContainer>
    );
  }

  const scheduledTime = scheduledDose?.time ?? medication.nextDose.time;
  const doseAmount = scheduledDose?.dose ?? medication.nextDose.amount;

  const saveLog = () => {
    Alert.alert("Medication logged", `${medication.name} was marked as ${status.toLowerCase()}.`);
  };

  return (
    <ScreenContainer>
      <MedicationScreenHeader onBack={() => router.back()} title="Log Medication" />

      <SectionCard title="Medication">
        <View style={styles.summary}>
          <View style={[styles.summaryIcon, { borderColor: medication.accentColor }]}>
            <MedicationIcon color={medication.accentColor} type={medication.type} />
          </View>
          <View style={styles.summaryCopy}>
            <Text style={styles.summaryTitle}>{medication.name}</Text>
            <Text style={styles.summaryText}>{doseAmount}</Text>
          </View>
        </View>

        <View style={styles.timeRow}>
          <View style={styles.timeField}>
            <FormField editable={false} label="Scheduled Time" value={scheduledTime} />
          </View>
          <View style={styles.timeField}>
            <FormField
              label="Actual Time Taken"
              onChangeText={setActualTime}
              value={actualTime}
            />
          </View>
        </View>

        <Text style={styles.groupLabel}>Status</Text>
        <StatusSegments
          onChange={setStatus}
          options={["Taken", "Skipped", "Missed"]}
          value={status}
        />

        <FormField
          label="Instructions / Notes"
          multiline
          onChangeText={setNotes}
          placeholder="Any additional notes..."
          value={notes}
        />
        <FormField
          label="Symptoms"
          multiline
          onChangeText={setSymptoms}
          placeholder="Any symptoms to remember?"
          value={symptoms}
        />
      </SectionCard>

      <View style={styles.buttonStack}>
        <PrimaryButton label={`Log ${status}`} onPress={saveLog} />
        <PrimaryButton
          label="Edit"
          onPress={() => router.push(`/medications/${medication.id}/edit`)}
          variant="secondary"
        />
        <Pressable
          accessibilityLabel="Delete medication"
          accessibilityRole="button"
          onPress={() =>
            Alert.alert("Delete medication", "This is mock data, so nothing will be deleted yet.")
          }
          style={({ pressed }) => [styles.deleteButton, pressed && styles.deletePressed]}
        >
          <Text style={styles.deleteText}>Delete</Text>
        </Pressable>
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
  summary: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.lg,
    marginBottom: spacing.lg
  },
  summaryIcon: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    height: 58,
    justifyContent: "center",
    width: 58
  },
  summaryCopy: {
    flex: 1,
    gap: spacing.xs
  },
  summaryTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: "900"
  },
  summaryText: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: "800"
  },
  timeRow: {
    flexDirection: "row",
    gap: spacing.md
  },
  timeField: {
    flex: 1
  },
  groupLabel: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: spacing.sm
  },
  buttonStack: {
    gap: spacing.md
  },
  deleteButton: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.danger,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 52,
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md
  },
  deletePressed: {
    backgroundColor: colors.surfaceMuted
  },
  deleteText: {
    color: colors.danger,
    fontSize: 17,
    fontWeight: "800"
  }
});
