import { PlusIcon } from "phosphor-react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenContainer } from "../../components/ScreenContainer";
import { SectionCard } from "../../components/SectionCard";
import { colors, spacing } from "../../constants/theme";
import {
  defaultScheduleDoses,
  getMedicationById
} from "../../features/medications/mockMedications";
import {
  MedicationScreenHeader,
  ToggleRow
} from "../../features/medications/components/MedicationForm";
import {
  OptionChip,
  ScheduleDoseCard,
  StepHeader
} from "../../features/medications/components/MedicationFlowControls";
import type { MedicationScheduleDose } from "../../features/medications/types";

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

export default function MedicationScheduleScreen() {
  const params = useLocalSearchParams<{
    id?: string | string[];
    mode?: string | string[];
    name?: string | string[];
    strength?: string | string[];
    unit?: string | string[];
  }>();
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
    <ScreenContainer>
      <MedicationScreenHeader
        onBack={() => router.back()}
        title={isEdit ? "Edit Schedule" : "Create Schedule"}
      />

      <SectionCard title={name}>
        <Text style={styles.description}>
          Set up when and how often you need to take this medication.
        </Text>
        <StepHeader number="1" title="Choose Frequency" />
        <View style={styles.optionGrid}>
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

        <PrimaryButton
          label="Add Another Time slot"
          leadingIcon={<PlusIcon size={20} color={colors.primary} />}
          onPress={addTimeSlot}
          style={styles.addSlotButton}
          variant="secondary"
        />
      </SectionCard>

      <ToggleRow
        enabled={remindersEnabled}
        label="Enable reminders for this medication"
        onPress={() => setRemindersEnabled((current) => !current)}
      />

      <View style={styles.actionRow}>
        <PrimaryButton label="Next" onPress={goToSummary} style={styles.actionButton} />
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
  description: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    marginBottom: spacing.lg
  },
  optionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.xl
  },
  addSlotButton: {
    marginTop: spacing.sm
  },
  actionRow: {
    flexDirection: "row",
    gap: spacing.md
  },
  actionButton: {
    flex: 1
  }
});
