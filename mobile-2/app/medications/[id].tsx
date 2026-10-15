import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenContainer } from "../../components/ScreenContainer";
import { SectionCard } from "../../components/SectionCard";
import { colors, radii, spacing } from "../../constants/theme";
import { useMedication } from "../../features/medications/hooks/MedicationProvider";
import { getMedicationById } from "../../features/medications/services/medicationService";
import { MedicationIcon } from "../../features/medications/components/MedicationGlyphs";
import {
  MedicationScreenHeader,
  DetailRow
} from "../../features/medications/components/MedicationForm";
import { TodayMedicationRow } from "../../features/medications/components/MedicationRows";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function MedicationDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const medicationId = getParam(params.id);
  const medication = getMedicationById(medicationId);
  const { todayDoses } = useMedication();

  if (!medication) {
    return (
      <ScreenContainer>
        <MedicationScreenHeader onBack={() => router.back()} title="Medication Details" />
        <SectionCard title="Medication not found">
          <Text style={styles.emptyText}>This mock medication is not available.</Text>
        </SectionCard>
      </ScreenContainer>
    );
  }

  const medicationTodayDoses = todayDoses.filter((dose) => dose.medicationId === medication.id);

  return (
    <ScreenContainer>
      <MedicationScreenHeader onBack={() => router.back()} title="Medication Details" />

      <SectionCard title={medication.name}>
        <View style={styles.summary}>
          <View style={[styles.summaryIcon, { borderColor: medication.accentColor }]}>
            <MedicationIcon color={medication.accentColor} type={medication.type} />
          </View>
          <View style={styles.summaryCopy}>
            <Text style={styles.summaryTitle}>{medication.doseLabel}</Text>
            <Text style={styles.summaryText}>{medication.schedule}</Text>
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
        <View style={styles.list}>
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
        <Text style={styles.instructions}>{medication.instructions}</Text>
      </SectionCard>

      <View style={styles.buttonStack}>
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
    marginBottom: spacing.md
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
    fontSize: 20,
    fontWeight: "900"
  },
  summaryText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20
  },
  list: {
    gap: spacing.md
  },
  instructions: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 22
  },
  buttonStack: {
    gap: spacing.md
  }
});
