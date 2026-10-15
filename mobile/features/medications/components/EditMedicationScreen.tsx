import { useState } from "react";
import { Text, View } from "react-native";
import { CaretDownIcon } from "phosphor-react-native";

import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { useMedicationCatalog, useMedicationNavigation, useMedicationRouteParams } from "../hooks/useMedicationView";
import { CalendarGlyph } from "./MedicationGlyphs";
import {
  FormField,
  MedicationScreenHeader,
  ToggleRow
} from "./MedicationForm";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function EditMedicationScreen() {
  const router = useMedicationNavigation();
  const params = useMedicationRouteParams<{ id?: string | string[] }>();
  const { getMedicationById } = useMedicationCatalog();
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
        <Text className="text-[15px] font-semibold leading-[22px] text-text-muted">This mock medication is not available.</Text>
      </ScreenContainer>
    );
  }

  const typeLabel = medication.type === "pill" ? "Tablet" : "Insulin";

  const goToSchedule = () => {
    router.push(`/medications/schedule?mode=edit&id=${medication.id}`);
  };

  return (
    <ScreenContainer>
      <MedicationScreenHeader onBack={() => router.back()} title="Edit Medication" />

      <FormField label="Medication Name *" onChangeText={setName} value={name} />
      <FormField
        editable={false}
        label="Medication Type *"
        trailing={<CaretDownIcon size={18} color="#667085" />}
        value={typeLabel}
      />

      <View className="mb-lg">
        <Text className="mb-xs text-[15px] font-extrabold text-text">Strength *</Text>
        <Text className="mb-md text-[12px] font-semibold leading-[17px] text-text-muted">
          The strength of each tablet/dose (e.g. Metformin 500mg)
        </Text>
        <View className="flex-row gap-md">
          <View className="flex-1">
            <FormField
              label="Strength Amount *"
              onChangeText={setStrengthAmount}
              placeholder="Select amount"
              value={strengthAmount}
            />
          </View>
          <View className="flex-1">
            <FormField
              label="Strength Unit *"
              onChangeText={setStrengthUnit}
              trailing={<CaretDownIcon size={18} color="#667085" />}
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

      <View className="flex-row gap-md">
        <View className="flex-1">
          <FormField
            label="Start Date *"
            onChangeText={setStartDate}
            trailing={<CalendarGlyph />}
            value={startDate}
          />
        </View>
        <View className="flex-1">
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

      <View className="flex-row gap-md">
        <View className="flex-1"><PrimaryButton label="Next" onPress={goToSchedule} /></View>
        <View className="flex-1"><PrimaryButton
          label="Cancel"
          onPress={() => router.back()}
          variant="secondary"
        /></View>
      </View>
    </ScreenContainer>
  );
}
