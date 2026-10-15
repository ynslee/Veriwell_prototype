import { PlusIcon } from "phosphor-react-native";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, PanResponder, Pressable, StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenContainer } from "../../components/ScreenContainer";
import { SectionCard } from "../../components/SectionCard";
import { colors, radii, spacing } from "../../constants/theme";
import { useMedication } from "../../features/medications/MedicationProvider";
import { getMedicationById, medications } from "../../features/medications/mockMedications";
import {
  ClockGlyph,
  SyringeGlyph
} from "../../features/medications/components/MedicationGlyphs";
import {
  ActionRow,
  MedicationRow,
  PagerDots,
  TodayMedicationRow
} from "../../features/medications/components/MedicationRows";

type MedicationSectionPage = 0 | 1;

export default function MedicationsScreen() {
  const [sectionPage, setSectionPage] = useState<MedicationSectionPage>(0);
  const { todayDoses } = useMedication();
  const nextReminder = todayDoses.find((dose) => dose.status !== "taken");
  const nextReminderMedication = getMedicationById(nextReminder?.medicationId);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 24 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dx < -40) {
            setSectionPage(1);
          }

          if (gesture.dx > 40) {
            setSectionPage(0);
          }
        }
      }),
    []
  );

  const showComingSoon = (label: string) => {
    Alert.alert(label, "This medication tool will be connected to real data later.");
  };

  const openMedication = (id: string) => {
    router.push(`/medications/${id}`);
  };

  const logMedication = (id: string, doseId?: string) => {
    router.push({
      pathname: "/medications/log/[id]",
      params: {
        id,
        ...(doseId ? { doseId } : {})
      }
    });
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>CARE PLAN</Text>
        <Text style={styles.title}>Medications</Text>
        <Text style={styles.subtitle}>
          Track upcoming doses, log medication, and review your schedule.
        </Text>
      </View>

      {nextReminder && nextReminderMedication ? (
        <Pressable
          accessibilityLabel={`Next reminder, ${nextReminder.name} ${nextReminder.dose} at ${nextReminder.time}`}
          accessibilityRole="button"
          onPress={() => openMedication(nextReminder.medicationId)}
          style={({ pressed }) => [styles.reminderCard, pressed && styles.pressedCard]}
        >
          <View style={styles.reminderIcon}>
            <ClockGlyph />
          </View>
          <View style={styles.reminderCopy}>
            <Text style={styles.reminderTitle}>Next Reminder</Text>
            <Text style={styles.reminderText}>
              {nextReminderMedication.name} x {nextReminder.dose} - {nextReminder.time}
            </Text>
          </View>
        </Pressable>
      ) : null}

      <SectionCard title={sectionPage === 0 ? "My Medications" : "Today's Medications"}>
        <View {...panResponder.panHandlers} style={styles.medicationList}>
          {sectionPage === 0
            ? medications.map((medication) => (
                <MedicationRow
                  key={medication.id}
                  medication={medication}
                  onLog={() => logMedication(medication.id)}
                  onOpen={() => openMedication(medication.id)}
                />
              ))
            : todayDoses.map((dose) => (
                <TodayMedicationRow
                  dose={dose}
                  key={dose.id}
                  medication={getMedicationById(dose.medicationId)}
                  onLog={() => logMedication(dose.medicationId, dose.id)}
                  onOpen={() => openMedication(dose.medicationId)}
                />
              ))}
        </View>
        <PagerDots
          activeIndex={sectionPage}
          count={2}
          onDotPress={(index) => setSectionPage(index as MedicationSectionPage)}
        />
      </SectionCard>

      <PrimaryButton
        accessibilityLabel="Add medication"
        label="Add Medication"
        leadingIcon={<PlusIcon size={20} color={colors.primary} />}
        onPress={() => router.push("/medications/add")}
        style={styles.addButton}
        variant="secondary"
      />

      <ActionRow
        accentColor={colors.primary}
        icon={<ClockGlyph />}
        label="Medication History"
        onPress={() => showComingSoon("Medication history")}
      />
      <ActionRow
        accentColor={colors.purple}
        icon={<SyringeGlyph color={colors.purple} />}
        label="Insulin Tools"
        onPress={() => showComingSoon("Insulin tools")}
      />
    </ScreenContainer>
  );
}

const cardShadow = {
  elevation: 3,
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.08,
  shadowRadius: 18
};

const styles = StyleSheet.create({
  header: {
    marginBottom: spacing.xl
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0,
    marginBottom: spacing.sm
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: 0,
    marginBottom: spacing.sm
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 23
  },
  reminderCard: {
    ...cardShadow,
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.lg,
    marginBottom: spacing.lg,
    minHeight: 82,
    padding: spacing.lg
  },
  pressedCard: {
    backgroundColor: colors.surfaceMuted
  },
  reminderIcon: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: 24,
    height: 48,
    justifyContent: "center",
    width: 48
  },
  reminderCopy: {
    flex: 1,
    gap: spacing.xs
  },
  reminderTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "900"
  },
  reminderText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20
  },
  medicationList: {
    gap: spacing.md
  },
  addButton: {
    marginBottom: spacing.lg
  }
});
