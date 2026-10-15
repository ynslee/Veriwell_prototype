import { StyleSheet, Text, View } from "react-native";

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
  const router = useMedicationNavigation();
  const params = useMedicationRouteParams<{ id?: string | string[] }>();
  const { getMedicationById } = useMedicationCatalog();
  const medicationId = getParam(params.id);
  const medication = getMedicationById(medicationId);
  const { todayDoses } = useMedication();

  if (!medication) {
    return (
      <ScreenContainer>
        <MedicationScreenHeader onBack={() => router.back()} title="Medication Details" />
        <SectionCard title="Medication not found">
          <Text className="text-[15px] font-semibold leading-[22px] text-text-muted">This mock medication is not available.</Text>
        </SectionCard>
      </ScreenContainer>
    );
  }

  const medicationTodayDoses = todayDoses.filter((dose) => dose.medicationId === medication.id);

  return (
    <ScreenContainer>
      <MedicationScreenHeader onBack={() => router.back()} title="Medication Details" />

      <SectionCard title={medication.name}>
        <View className="mb-md flex-row items-center gap-lg">
          <View className="h-[58px] w-[58px] items-center justify-center rounded-md border bg-surface-muted" style={{ borderColor: medication.accentColor, borderWidth: StyleSheet.hairlineWidth }}>
            <MedicationIcon color={medication.accentColor} type={medication.type} />
          </View>
          <View className="flex-1 gap-xs">
            <Text className="text-[20px] font-black text-text">{medication.doseLabel}</Text>
            <Text className="text-[14px] font-bold leading-[20px] text-text-muted">{medication.schedule}</Text>
          </View>
        </View>
        <DetailRow label="Next dose" value={`${medication.nextDose.amount} at ${medication.nextDose.time}`} />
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
        <Text className="text-[15px] font-semibold leading-[22px] text-text">{medication.instructions}</Text>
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
