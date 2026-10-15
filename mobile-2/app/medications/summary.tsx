import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenContainer } from "../../components/ScreenContainer";
import { SectionCard } from "../../components/SectionCard";
import { colors, radii, spacing } from "../../constants/theme";
import { getMedicationById } from "../../features/medications/services/medicationService";
import {
  CalendarGlyph,
  ClockGlyph,
  MedicationIcon,
  PillGlyph
} from "../../features/medications/components/MedicationGlyphs";
import { MedicationScreenHeader } from "../../features/medications/components/MedicationForm";
import {
  StatusBadge,
  SummaryInfoRow,
  SummaryMetric
} from "../../features/medications/components/MedicationFlowControls";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function MedicationSummaryScreen() {
  const params = useLocalSearchParams<{
    frequency?: string | string[];
    id?: string | string[];
    mode?: string | string[];
    name?: string | string[];
  }>();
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
        <View style={styles.summaryHeader}>
          <View style={[styles.medicationIconShell, { borderColor: accentColor }]}>
            <MedicationIcon color={accentColor} type={type} />
          </View>
          <View style={styles.summaryTitleWrap}>
            <Text style={styles.medicationName}>{name}</Text>
            <Text style={styles.medicationType}>{type === "pill" ? "Tablet" : "Insulin"}</Text>
          </View>
        </View>

        <View style={styles.metricRow}>
          <SummaryMetric label="Dosage" value={dosage} />
          <SummaryMetric label="Frequency" value={frequency} />
        </View>

        <SummaryInfoRow icon={<ClockGlyph />} label="Schedule" value={schedule} />
        <SummaryInfoRow icon={<CalendarGlyph />} label="Duration" value="Started 2026-01-01" />
        <SummaryInfoRow icon={<PillGlyph color={colors.primary} />} label="Tag" value={tags} />
        <SummaryInfoRow icon={<CalendarGlyph />} label="Instructions" value={instructions} />

        <View style={styles.remindersBand}>
          <Text style={styles.remindersLabel}>Reminders</Text>
          <StatusBadge label="Enabled" />
        </View>
      </SectionCard>

      <View style={styles.actionRow}>
        <PrimaryButton
          label="Save & Continue"
          onPress={goToReminders}
          style={styles.actionButton}
        />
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
  summaryHeader: {
    alignItems: "center",
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.lg,
    marginBottom: spacing.lg,
    paddingBottom: spacing.lg
  },
  medicationIconShell: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    height: 54,
    justifyContent: "center",
    width: 54
  },
  summaryTitleWrap: {
    flex: 1
  },
  medicationName: {
    color: colors.text,
    fontSize: 19,
    fontWeight: "900",
    marginBottom: spacing.xs
  },
  medicationType: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: "700"
  },
  metricRow: {
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.xl
  },
  remindersBand: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.xl,
    minHeight: 58,
    paddingHorizontal: spacing.lg
  },
  remindersLabel: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "900"
  },
  actionRow: {
    flexDirection: "row",
    gap: spacing.md
  },
  actionButton: {
    flex: 1
  }
});
