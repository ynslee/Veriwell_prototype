import { useState } from "react";
import { Text, View } from "react-native";

import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { CalendarGlyph, SearchGlyph } from "./MedicationGlyphs";
import {
  FormField,
  MedicationScreenHeader,
  ToggleRow
} from "./MedicationForm";
import { OptionChip, SelectableField } from "./MedicationChoiceControls";
import { useMedicationNavigation, useMedicationRouteParams } from "../hooks/useMedicationView";

const medicationTypes = ["Tablet", "Capsule", "Liquid", "Injection", "Topical", "Other"];
const strengthUnits = ["mg", "g", "ml", "mcg", "units"];

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function AddMedicationScreen() {
  const router = useMedicationNavigation();
  const params = useMedicationRouteParams<{ medicationName?: string | string[] }>();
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

      <Text className="mb-sm text-[15px] font-extrabold text-text">Medication Type *</Text>
      <View className="mb-lg flex-row flex-wrap gap-sm">
        {medicationTypes.map((medicationType) => (
          <OptionChip
            key={medicationType}
            label={medicationType}
            onPress={() => setType(medicationType)}
            selected={type === medicationType}
          />
        ))}
      </View>

      <View className="mb-lg">
        <Text className="mb-sm text-[15px] font-extrabold text-text">Strength *</Text>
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
            <Text className="mb-sm text-[15px] font-extrabold text-text">Strength Unit *</Text>
            <View className="flex-row flex-wrap gap-sm">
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
