import { useState } from "react";
import { View } from "react-native";
import { PlusIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, sizing } from "../../../constants/tokens";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { useMedicationCatalog, useMedicationNavigation, useMedicationRouteParams } from "../hooks/useMedicationView";
import {
  MedicationScreenHeader,
  ToggleRow
} from "./MedicationForm";
import { OptionChip } from "./MedicationChoiceControls";
import {
  ScheduleDoseCard,
  StepHeader
} from "./MedicationScheduleControls";
import type { MedicationScheduleDose } from "../types";

const frequencies = [
  "Once Daily",
  "Twice Daily",
  "Three times Daily",
  "Once weekly",
  "Custom"
];

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function MedicationScheduleScreen() {
  const router = useMedicationNavigation();
  const params = useMedicationRouteParams<{
    id?: string | string[];
    mode?: string | string[];
    name?: string | string[];
    strength?: string | string[];
    unit?: string | string[];
  }>();
  const { defaultScheduleDoses, getMedicationById } = useMedicationCatalog();
  const mode = getParam(params.mode);
  const medicationId = getParam(params.id);
  const medication = getMedicationById(medicationId);
  const isEdit = mode === "edit";
  const name = medication?.name ?? getParam(params.name) ?? "New medication";
  const strength = medication?.strengthAmount ?? getParam(params.strength) ?? "500";
  const unit = medication?.strengthUnit ?? getParam(params.unit) ?? "mg";
  const [frequency, setFrequency] = useState(medication?.frequency ?? "Twice Daily");
  const [doses, setDoses] = useState<MedicationScheduleDose[]>(
    medication?.scheduleDoses ?? defaultScheduleDoses
  );
  const [remindersEnabled, setRemindersEnabled] = useState(
    medication?.remindersEnabled ?? true
  );

  const updateDose = (
    id: string,
    updater: (dose: MedicationScheduleDose) => MedicationScheduleDose
  ) => {
    setDoses((current) => current.map((dose) => (dose.id === id ? updater(dose) : dose)));
  };

  const addTimeSlot = () => {
    setDoses((current) => [
      ...current,
      {
        id: `dose-${current.length + 1}`,
        label: `Dose ${current.length + 1}`,
        time: "12:00",
        quantity: "1 pill",
        tag: "With food",
        days: ["M", "T", "W", "T", "F"],
        reminderEnabled: remindersEnabled
      }
    ]);
  };

  const goToSummary = () => {
    router.push(
      `/medications/summary?mode=${isEdit ? "edit" : "add"}&id=${encodeURIComponent(medication?.id ?? "")}&name=${encodeURIComponent(name)}&frequency=${encodeURIComponent(frequency)}`
    );
  };

  return (
    <ScreenContainer maxWidth="form">
      <MedicationScreenHeader
        onBack={() => router.back()}
        title={isEdit ? "Edit Schedule" : "Create Schedule"}
      />

      <SectionCard title={name}>
        <Text variant="small" weight="semibold" tone="muted" className="mb-lg">
          Set up when and how often you need to take this medication.
        </Text>
        <StepHeader number="1" title="Choose Frequency" />
        <View className="mb-xl flex-row flex-wrap gap-sm">
          {frequencies.map((option) => (
            <OptionChip
              key={option}
              label={option}
              onPress={() => setFrequency(option)}
              selected={frequency === option}
            />
          ))}
        </View>

        <StepHeader number="2" title="Set Schedule Details" />
        {doses.map((dose, index) => (
          <ScheduleDoseCard
            dose={dose}
            index={index}
            key={dose.id}
            onQuantityChange={(value) =>
              updateDose(dose.id, (current) => ({ ...current, quantity: value }))
            }
            onReminderToggle={() =>
              updateDose(dose.id, (current) => ({
                ...current,
                reminderEnabled: !current.reminderEnabled
              }))
            }
            onTagChange={(value) =>
              updateDose(dose.id, (current) => ({ ...current, tag: value }))
            }
            onTimeChange={(value) =>
              updateDose(dose.id, (current) => ({ ...current, time: value }))
            }
            strengthHint={`Each tablet is ${strength}${unit}`}
          />
        ))}

        <View className="mt-sm">
          <PrimaryButton
            label="Add Another Time slot"
            leadingIcon={<PlusIcon size={sizing["icon-sm"]} color={colors.primary} />}
            onPress={addTimeSlot}
            variant="secondary"
          />
        </View>
      </SectionCard>

      <ToggleRow
        enabled={remindersEnabled}
        label="Enable reminders for this medication"
        onPress={() => setRemindersEnabled((current) => !current)}
      />

      <View className="flex-row flex-wrap gap-md">
        <View className="min-w-0 flex-1 basis-1/3"><PrimaryButton label="Next" onPress={goToSummary} /></View>
        <View className="min-w-0 flex-1 basis-1/3"><PrimaryButton
          label="Cancel"
          onPress={() => router.back()}
          variant="secondary"
        /></View>
      </View>
    </ScreenContainer>
  );
}
