import { medicationFrequencyOptions } from "../constants";
import { formatList } from "../../../src/i18n/format";
import { useTranslation } from "react-i18next";
import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { StyleSheet, View } from "react-native";

import { Text } from "../../../components/ui/Text";
import { colors } from "../../../constants/tokens";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { useMedicationCatalog, useMedicationNavigation, useMedicationRouteParams } from "../hooks/useMedicationView";
import {
  CalendarGlyph,
  ClockGlyph,
  MedicationIcon,
  PillGlyph
} from "./MedicationGlyphs";
import { MedicationScreenHeader } from "./MedicationForm";
import {
  StatusBadge,
  SummaryInfoRow,
  SummaryMetric
} from "./MedicationSummaryControls";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function MedicationSummaryScreen() {
  const { t } = useTranslation(["medications","common"]);
  const router = useMedicationNavigation();
  const params = useMedicationRouteParams<{
    frequency?: string | string[];
    id?: string | string[];
    mode?: string | string[];
    name?: string | string[];
  }>();
  const { getMedicationById } = useMedicationCatalog();
  const medication = getMedicationById(getParam(params.id));
  const name = medication?.name ?? getParam(params.name) ?? "Metformin 500mg";
  const frequency = medication?.frequency ?? getParam(params.frequency) ?? t("medications:summary.defaultFrequency");
  const frequencyKey = medicationFrequencyOptions.find((option) => option.value === frequency)?.labelKey;
  const frequencyLabel = !medication && frequencyKey ? t(frequencyKey) : frequency;
  const type = medication?.type ?? "pill";
  const accentColor = medication?.accentColor ?? colors.primary;
  const { formatClockTime } = useTimePreferences();
  const schedule = medication ? formatList(medication.scheduleDoses.map((dose) => formatClockTime(dose.time))) : formatList(["08:00", "19:00"].map(formatClockTime));
  const tags = medication ? formatList(medication.scheduleDoses.map((dose) => dose.tag)) : t("medications:summary.defaultTags");
  const dosage = medication?.doseLabel ?? t("medications:summary.defaultDosage");
  const instructions = medication?.instructions ?? t("medications:summary.defaultInstructions");

  const goToReminders = () => {
    router.push(
      `/medications/reminders?id=${encodeURIComponent(medication?.id ?? "")}&name=${encodeURIComponent(name)}`
    );
  };

  return (
    <ScreenContainer maxWidth="form">
      <MedicationScreenHeader onBack={() => router.back()} title={t("medications:summary.title")} />

      <SectionCard title={name}>
        <View className="mb-lg flex-row flex-wrap items-center gap-lg border-b border-border pb-lg" style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>
          <View className="min-h-button min-w-button shrink-0 p-xs items-center justify-center rounded-md border bg-surface-muted" style={{ borderColor: accentColor, borderWidth: StyleSheet.hairlineWidth }}>
            <MedicationIcon color={accentColor} type={type} />
          </View>
          <View className="min-w-0 flex-1 basis-1/3">
            <Text variant="section-title" weight="black" className="mb-xs">{name}</Text>
            <Text variant="caption" weight="bold" tone="muted">{type === "pill" ? t("medications:types.tabletLabel") : t("medications:types.insulinLabel")}</Text>
          </View>
        </View>

        <View className="mb-xl flex-row flex-wrap gap-md">
          <SummaryMetric label={t("medications:summary.dosageLabel")} value={dosage} />
          <SummaryMetric label={t("medications:details.frequencyLabel")} value={frequencyLabel} />
        </View>

        <SummaryInfoRow icon={<ClockGlyph />} label={t("medications:summary.scheduleLabel")} value={schedule} />
        <SummaryInfoRow icon={<CalendarGlyph />} label={t("medications:summary.durationLabel")} value={t("medications:summary.durationValue")} />
        <SummaryInfoRow icon={<PillGlyph color={colors.primary} />} label={t("medications:summary.tagLabel")} value={tags} />
        <SummaryInfoRow icon={<CalendarGlyph />} label={t("medications:details.instructionsHeading")} value={instructions} />

        <View className="mt-xl min-h-button flex-row flex-wrap items-center justify-between gap-sm py-sm rounded-md bg-surface-muted px-lg">
          <Text variant="body" weight="black">{t("medications:details.remindersLabel")}</Text>
          <StatusBadge label={t("medications:details.enabledLabel")} />
        </View>
      </SectionCard>

      <View className="flex-row flex-wrap gap-md">
        <View className="min-w-0 flex-1 basis-1/3"><PrimaryButton
          label={t("medications:summary.continueButton")}
          onPress={goToReminders}
        /></View>
        <View className="min-w-0 flex-1 basis-1/3"><PrimaryButton
          label={t("common:actions.cancel")}
          onPress={() => router.back()}
          variant="secondary"
        /></View>
      </View>
    </ScreenContainer>
  );
}
