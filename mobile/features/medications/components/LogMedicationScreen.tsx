import { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { colors } from "../../../constants/theme";
import { useMedication } from "../hooks/MedicationProvider";
import { useMedicationCatalog, useMedicationNavigation, useMedicationRouteParams } from "../hooks/useMedicationView";
import { MedicationIcon } from "./MedicationGlyphs";
import {
  FormField,
  MedicationScreenHeader,
  StatusSegments
} from "./MedicationForm";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function LogMedicationScreen() {
  const router = useMedicationNavigation();
  const params = useMedicationRouteParams<{ doseId?: string | string[]; id?: string | string[] }>();
  const { getMedicationById } = useMedicationCatalog();
  const medicationId = getParam(params.id);
  const doseId = getParam(params.doseId);
  const medication = getMedicationById(medicationId);
  const { markDoseTaken, markMedicationTaken, todayDoses } = useMedication();
  const [status, setStatus] = useState("Taken");
  const [actualTime, setActualTime] = useState("9:24 PM");
  const [notes, setNotes] = useState("");
  const [symptoms, setSymptoms] = useState("");

  const scheduledDose = useMemo(() => {
    if (!medication) {
      return undefined;
    }

    return (
      todayDoses.find((dose) => dose.id === doseId) ??
      todayDoses.find((dose) => dose.medicationId === medication.id && dose.status !== "taken") ??
      todayDoses.find((dose) => dose.medicationId === medication.id)
    );
  }, [doseId, medication, todayDoses]);

  if (!medication) {
    return (
      <ScreenContainer>
        <MedicationScreenHeader onBack={() => router.back()} title="Log Medication" />
        <SectionCard title="Medication not found">
          <Text className="text-[15px] font-semibold leading-[22px] text-text-muted">This mock medication is not available.</Text>
        </SectionCard>
      </ScreenContainer>
    );
  }

  const scheduledTime = scheduledDose?.time ?? medication.nextDose.time;
  const doseAmount = scheduledDose?.dose ?? medication.nextDose.amount;

  const saveLog = () => {
    if (scheduledDose) {
      markDoseTaken(scheduledDose.id);
    } else {
      markMedicationTaken(medication.id);
    }

    router.replace("/medications");
  };

  return (
    <ScreenContainer>
      <MedicationScreenHeader onBack={() => router.back()} title="Log Medication" />

      <SectionCard title="Medication">
        <View className="mb-lg flex-row items-center gap-lg">
          <View className="h-[58px] w-[58px] items-center justify-center rounded-md border bg-surface-muted" style={{ borderColor: medication.accentColor, borderWidth: StyleSheet.hairlineWidth }}>
            <MedicationIcon color={medication.accentColor} type={medication.type} />
          </View>
          <View className="flex-1 gap-xs">
            <Text className="text-[19px] font-black text-text">{medication.name}</Text>
            <Text className="text-[15px] font-extrabold text-text-muted">{doseAmount}</Text>
          </View>
        </View>

        <View className="flex-row gap-md">
          <View className="flex-1">
            <FormField editable={false} label="Scheduled Time" value={scheduledTime} />
          </View>
          <View className="flex-1">
            <FormField
              label="Actual Time Taken"
              onChangeText={setActualTime}
              value={actualTime}
            />
          </View>
        </View>

        <Text className="mb-sm text-[15px] font-extrabold text-text">Status</Text>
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

      <View className="gap-md">
        <PrimaryButton label="Log" onPress={saveLog} />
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
          className="min-h-[52px] items-center justify-center rounded-md border border-danger bg-surface px-xl py-md"
          style={({ pressed }) => [
            { borderWidth: StyleSheet.hairlineWidth },
            pressed && { backgroundColor: colors.surfaceMuted }
          ]}
        >
          <Text className="text-[17px] font-extrabold text-danger">Delete</Text>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}
