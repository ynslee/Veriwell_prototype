import { StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { colors } from "../../../constants/theme";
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
  const frequency = medication?.frequency ?? getParam(params.frequency) ?? "Twice daily";
  const type = medication?.type ?? "pill";
  const accentColor = medication?.accentColor ?? colors.primary;
  const schedule = medication?.scheduleDoses.map((dose) => dose.time).join(", ") ?? "08:00, 19:00";
  const tags = medication?.scheduleDoses.map((dose) => dose.tag).join(", ") ?? "With Breakfast, With Dinner";
  const dosage = medication?.doseLabel ?? "Total 3 pills";
  const instructions = medication?.instructions ?? "Take with food";

  const goToReminders = () => {
    router.push(
      `/medications/reminders?id=${encodeURIComponent(medication?.id ?? "")}&name=${encodeURIComponent(name)}`
    );
  };

  return (
    <ScreenContainer>
      <MedicationScreenHeader onBack={() => router.back()} title="Summary" />

      <SectionCard title={name}>
        <View className="mb-lg flex-row items-center gap-lg border-b border-border pb-lg" style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>
          <View className="h-[54px] w-[54px] items-center justify-center rounded-md border bg-surface-muted" style={{ borderColor: accentColor, borderWidth: StyleSheet.hairlineWidth }}>
            <MedicationIcon color={accentColor} type={type} />
          </View>
          <View className="flex-1">
            <Text className="mb-xs text-[19px] font-black text-text">{name}</Text>
            <Text className="text-[13px] font-bold text-text-muted">{type === "pill" ? "Tablet" : "Insulin"}</Text>
          </View>
        </View>

        <View className="mb-xl flex-row gap-md">
          <SummaryMetric label="Dosage" value={dosage} />
          <SummaryMetric label="Frequency" value={frequency} />
        </View>

        <SummaryInfoRow icon={<ClockGlyph />} label="Schedule" value={schedule} />
        <SummaryInfoRow icon={<CalendarGlyph />} label="Duration" value="Started 2026-01-01" />
        <SummaryInfoRow icon={<PillGlyph color={colors.primary} />} label="Tag" value={tags} />
        <SummaryInfoRow icon={<CalendarGlyph />} label="Instructions" value={instructions} />

        <View className="mt-xl min-h-[58px] flex-row items-center justify-between rounded-md bg-surface-muted px-lg">
          <Text className="text-[15px] font-black text-text">Reminders</Text>
          <StatusBadge label="Enabled" />
        </View>
      </SectionCard>

      <View className="flex-row gap-md">
        <View className="flex-1"><PrimaryButton
          label="Save & Continue"
          onPress={goToReminders}
        /></View>
        <View className="flex-1"><PrimaryButton
          label="Cancel"
          onPress={() => router.back()}
          variant="secondary"
        /></View>
      </View>
    </ScreenContainer>
  );
}
