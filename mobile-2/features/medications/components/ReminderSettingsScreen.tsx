import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { colors, radii, spacing } from "../../../constants/theme";
import { useMedicationCatalog, useMedicationNavigation, useMedicationRouteParams } from "../hooks/useMedicationView";
import { ClockGlyph } from "./MedicationGlyphs";
import {
  MedicationScreenHeader,
  ToggleRow
} from "./MedicationForm";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function ReminderSettingsScreen() {
  const router = useMedicationNavigation();
  const params = useMedicationRouteParams<{ id?: string | string[]; name?: string | string[] }>();
  const { getMedicationById } = useMedicationCatalog();
  const medication = getMedicationById(getParam(params.id));
  const name = medication?.name ?? getParam(params.name) ?? "Metformin 500mg";
  const [enabled, setEnabled] = useState(true);
  const [quickActions, setQuickActions] = useState(true);

  return (
    <ScreenContainer>
      <MedicationScreenHeader onBack={() => router.back()} title="Reminder Settings" />

      <ToggleRow
        enabled={enabled}
        label="Enable reminders"
        onPress={() => setEnabled((current) => !current)}
      />

      <SectionCard title="Reminder Times">
        <ReminderTimeRow label="Morning" value="8:00 AM" />
        <ReminderTimeRow label="Evening" value="8:00 PM" />
      </SectionCard>

      <SectionCard title="Notification Preview">
        <View style={styles.previewBox}>
          <View style={styles.previewHeader}>
            <ClockGlyph />
            <View style={styles.previewCopy}>
              <Text style={styles.previewTitle}>Time to take your medication</Text>
              <Text style={styles.previewText}>{name}</Text>
            </View>
          </View>
          <View style={styles.previewActions}>
            <PrimaryButton label="Mark as Taken" onPress={() => {}} style={styles.previewButton} />
            <PrimaryButton
              label="Skip"
              onPress={() => {}}
              style={styles.previewButton}
              variant="secondary"
            />
          </View>
        </View>
      </SectionCard>

      <ToggleRow
        enabled={quickActions}
        label="Quick Actions"
        onPress={() => setQuickActions((current) => !current)}
      />
      <Text style={styles.helperText}>Allow marking as taken from notification.</Text>

      <View style={styles.actionRow}>
        <PrimaryButton
          label="Save"
          onPress={() => router.replace("/medications")}
          style={styles.actionButton}
        />
        <PrimaryButton
          label="Back"
          onPress={() => router.back()}
          style={styles.actionButton}
          variant="secondary"
        />
      </View>
    </ScreenContainer>
  );
}

function ReminderTimeRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.timeRow}>
      <Text style={styles.timeLabel}>{label}</Text>
      <Text style={styles.timeValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  timeRow: {
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: spacing.md
  },
  timeLabel: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800"
  },
  timeValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "900"
  },
  previewBox: {
    borderColor: colors.primary,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md
  },
  previewHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md
  },
  previewCopy: {
    flex: 1
  },
  previewTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "900",
    marginBottom: spacing.xs
  },
  previewText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: "700"
  },
  previewActions: {
    flexDirection: "row",
    gap: spacing.sm
  },
  previewButton: {
    flex: 1,
    minHeight: 42
  },
  helperText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
    marginBottom: spacing.xl,
    marginTop: -spacing.lg
  },
  actionRow: {
    flexDirection: "row",
    gap: spacing.md
  },
  actionButton: {
    flex: 1
  }
});
