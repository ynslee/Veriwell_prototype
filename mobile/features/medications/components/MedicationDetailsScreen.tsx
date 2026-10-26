import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { StyleSheet, View } from "react-native";

import { Text } from "../../../components/ui/Text";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { useMedication } from "../hooks/MedicationProvider";
import { useMedicationCatalog, useMedicationNavigation, useMedicationRouteParams } from "../hooks/useMedicationView";
import { MedicationIcon } from "./MedicationGlyphs";
import {
  MedicationScreenHeader,
  DetailRow
} from "./MedicationForm";
import { TodayMedicationRow } from "./MedicationRows";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function MedicationDetailsScreen() {
  const { formatClockTime } = useTimePreferences();
  const router = useMedicationNavigation();
  const params = useMedicationRouteParams<{ id?: string | string[] }>();
  const { getMedicationById } = useMedicationCatalog();
  const medicationId = getParam(params.id);
  const medication = getMedicationById(medicationId);
  const { todayDoses } = useMedication();

  if (!medication) {
    return (
      <ScreenContainer maxWidth="form">
        <MedicationScreenHeader onBack={() => router.back()} title="Medication Details" />
        <SectionCard title="Medication not found">
          <Text variant="body" weight="semibold" tone="muted">This mock medication is not available.</Text>
        </SectionCard>
      </ScreenContainer>
    );
  }

  const medicationTodayDoses = todayDoses.filter((dose) => dose.medicationId === medication.id);

  return (
    <ScreenContainer maxWidth="form">
      <MedicationScreenHeader onBack={() => router.back()} title="Medication Details" />

      <SectionCard title={medication.name}>
        <View className="mb-md flex-row flex-wrap items-center gap-lg">
          <View className="min-h-button min-w-button shrink-0 p-xs items-center justify-center rounded-md border bg-surface-muted" style={{ borderColor: medication.accentColor, borderWidth: StyleSheet.hairlineWidth }}>
            <MedicationIcon color={medication.accentColor} type={medication.type} />
          </View>
          <View className="min-w-0 flex-1 basis-1/2 gap-xs">
            <Text variant="title" weight="black">{medication.doseLabel}</Text>
            <Text variant="small" weight="bold" tone="muted">{medication.schedule}</Text>
          </View>
        </View>
        <DetailRow label="Next dose" value={`${medication.nextDose.amount} at ${formatClockTime(medication.nextDose.time)}`} />
        <DetailRow label="Frequency" value={medication.frequency} />
        <DetailRow
          label="Strength"
          value={`${medication.strengthAmount} ${medication.strengthUnit}`}
        />
        <DetailRow label="Start date" value={medication.startDate} />
        <DetailRow
          label="Reminders"
          value={medication.remindersEnabled ? "Enabled" : "Disabled"}
        />
      </SectionCard>

      <SectionCard title="Today's Medications">
        <View className="gap-md">
          {medicationTodayDoses.map((dose) => (
            <TodayMedicationRow
              dose={dose}
              key={dose.id}
              medication={medication}
              onLog={() =>
                router.push({
                  pathname: "/medications/log/[id]",
                  params: {
                    doseId: dose.id,
                    id: medication.id
                  }
                })
              }
              onOpen={() => router.push(`/medications/${medication.id}`)}
            />
          ))}
        </View>
      </SectionCard>

      <SectionCard title="Instructions">
        <Text variant="body" weight="semibold">{medication.instructions}</Text>
      </SectionCard>

      <View className="gap-md">
        <PrimaryButton
          label="Edit"
          onPress={() => router.push(`/medications/${medication.id}/edit`)}
        />
        <PrimaryButton
          label="Log Medication"
          onPress={() => router.push(`/medications/log/${medication.id}`)}
          variant="secondary"
        />
      </View>
    </ScreenContainer>
  );
}
