import { useTranslation } from "react-i18next";
import { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";

import { Text } from "../../../components/ui/Text";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { parseClockTime } from "../../../utils/time";
import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { colors, fontScaling, sizing, spacing, typography } from "../../../constants/tokens";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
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
  const { t } = useTranslation(["medications","common"]);
  const router = useMedicationNavigation();
  const { fontScale } = useBreakpoint();
  const { timeFormat } = useTimePreferences();
  const textScale = Math.min(fontScale, fontScaling.constrainedMax);
  // Reserve room for four digits and a colon, the period control and the clock.
  // Let flex wrap the complete fields before any of these controls is squeezed.
  const timeFieldBasis = typography.body.size * 4 * textScale + sizing["touch-compact"] + spacing.sm * 2
    + (timeFormat === "12h" ? Math.max(sizing["touch-compact"], typography.small.size * 2 * textScale + spacing.xs * 2) + spacing.xs : 0);
  const params = useMedicationRouteParams<{ doseId?: string | string[]; id?: string | string[] }>();
  const { getMedicationById } = useMedicationCatalog();
  const medicationId = getParam(params.id);
  const doseId = getParam(params.doseId);
  const medication = getMedicationById(medicationId);
  const { markDoseTaken, markMedicationTaken, todayDoses } = useMedication();
  const [status, setStatus] = useState("Taken");
  const [attempted, setAttempted] = useState(false);
  const [actualTime, setActualTime] = useState("21:24");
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
      <ScreenContainer maxWidth="form">
        <MedicationScreenHeader onBack={() => router.back()} title={t("medications:log.title")} />
        <SectionCard title={t("medications:log.missingTitle")}>
          <Text variant="body" weight="semibold" tone="muted">{t("medications:form.missingMessage")}</Text>
        </SectionCard>
      </ScreenContainer>
    );
  }

  const scheduledTime = scheduledDose?.time ?? medication.nextDose.time;
  const doseAmount = scheduledDose?.dose ?? medication.nextDose.amount;

  const invalidTime = !parseClockTime(actualTime);
  const saveLog = () => {
    setAttempted(true);
    if (invalidTime) return;
    if (scheduledDose) {
      markDoseTaken(scheduledDose.id);
    } else {
      markMedicationTaken(medication.id);
    }

    router.replace("/medications");
  };

  return (
    <ScreenContainer maxWidth="form">
      <MedicationScreenHeader onBack={() => router.back()} title={t("medications:log.title")} />

      <SectionCard title={t("medications:log.medicationHeading")}>
        <View className="mb-lg flex-row flex-wrap items-center gap-lg">
          <View className="min-h-button min-w-button shrink-0 p-xs items-center justify-center rounded-md border bg-surface-muted" style={{ borderColor: medication.accentColor, borderWidth: StyleSheet.hairlineWidth }}>
            <MedicationIcon color={medication.accentColor} type={medication.type} />
          </View>
          <View className="min-w-0 flex-1 basis-1/2 gap-xs">
            <Text variant="section-title" weight="black">{medication.name}</Text>
            <Text variant="body" weight="extrabold" tone="muted">{doseAmount}</Text>
          </View>
        </View>

        <View className="flex-row flex-wrap items-end gap-md">
          <View className="min-w-0 max-w-full grow shrink" style={{ flexBasis: timeFieldBasis }}>
            <FormField time editable={false} label={t("medications:log.scheduledTimeLabel")} value={scheduledTime} />
          </View>
          <View className="min-w-0 max-w-full grow shrink" style={{ flexBasis: timeFieldBasis }}>
            <FormField
              time
              label={t("medications:log.actualTimeLabel")}
              error={attempted && invalidTime ? t("medications:form.invalidTime") : undefined}
              onChangeText={setActualTime}
              value={actualTime}
            />
          </View>
        </View>

        <Text variant="body" weight="extrabold" className="mb-sm">{t("medications:log.statusHeading")}</Text>
        <StatusSegments
          onChange={setStatus}
          options={["Taken", "Skipped", "Missed"]}
          value={status}
        />

        <FormField
          label={t("medications:form.notesLabel")}
          multiline
          onChangeText={setNotes}
          placeholder={t("medications:log.notesPlaceholder")}
          value={notes}
        />
        <FormField
          label={t("medications:log.symptomsLabel")}
          multiline
          onChangeText={setSymptoms}
          placeholder={t("medications:log.symptomsPlaceholder")}
          value={symptoms}
        />
      </SectionCard>

      <View className="gap-md">
        <PrimaryButton label={t("medications:log.submitButton")} onPress={saveLog} />
        <PrimaryButton
          label={t("medications:log.editButton")}
          onPress={() => router.push(`/medications/${medication.id}/edit`)}
          variant="secondary"
        />
        <Pressable
          accessibilityLabel={t("medications:log.deleteLabel")}
          accessibilityRole="button"
          onPress={() =>
            Alert.alert(t("medications:log.deleteLabel"), t("medications:log.deleteDemoMessage"))
          }
          className="min-h-button items-center justify-center rounded-md border border-danger bg-surface px-xl py-md"
          style={({ pressed }) => [
            { borderWidth: StyleSheet.hairlineWidth },
            pressed && { backgroundColor: colors.surfaceMuted }
          ]}
        >
          <Text variant="body-lg" weight="extrabold" tone="danger" constrained className="text-center">{t("common:actions.delete")}</Text>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}
