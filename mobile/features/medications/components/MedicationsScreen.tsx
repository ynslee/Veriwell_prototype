import { useMemo, useState } from "react";
import { Alert, PanResponder, Pressable, StyleSheet, View } from "react-native";
import { PlusIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, shadows, sizing } from "../../../constants/tokens";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { useMedication } from "../hooks/MedicationProvider";
import { useMedicationCatalog, useMedicationNavigation } from "../hooks/useMedicationView";
import {
  ClockGlyph,
  SyringeGlyph
} from "./MedicationGlyphs";
import {
  ActionRow,
  MedicationRow,
  PagerDots,
  TodayMedicationRow
} from "./MedicationRows";

type MedicationSectionPage = 0 | 1;

export function MedicationsScreen() {
  const [sectionPage, setSectionPage] = useState<MedicationSectionPage>(0);
  const { todayDoses } = useMedication();
  const router = useMedicationNavigation();
  const { getMedicationById, medications } = useMedicationCatalog();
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
      <View className="mb-xl">
        <Text variant="caption" weight="black" tone="primary" className="mb-sm">CARE PLAN</Text>
        <Text variant="headline" weight="black" className="mb-sm">Medications</Text>
        <Text variant="small" weight="semibold" tone="muted">
          Track upcoming doses, log medication, and review your schedule.
        </Text>
      </View>

      {nextReminder && nextReminderMedication ? (
        <Pressable
          accessibilityLabel={`Next reminder, ${nextReminder.name} ${nextReminder.dose} at ${nextReminder.time}`}
          accessibilityRole="button"
          onPress={() => openMedication(nextReminder.medicationId)}
          className="mb-lg flex-row flex-wrap items-center gap-lg rounded-md border border-border bg-surface p-lg"
          style={({ pressed }) => [cardShadow, { borderWidth: StyleSheet.hairlineWidth }, pressed && { backgroundColor: colors.surfaceMuted }]}
        >
          <View className="size-avatar-lg shrink-0 items-center justify-center rounded-full bg-surface-muted">
            <ClockGlyph />
          </View>
          <View className="min-w-0 flex-1 basis-1/2 gap-xs">
            <Text variant="section-title" weight="black">Next Reminder</Text>
            <Text variant="small" weight="bold" tone="muted">
              {nextReminderMedication.name} x {nextReminder.dose} - {nextReminder.time}
            </Text>
          </View>
        </Pressable>
      ) : null}

      <SectionCard title={sectionPage === 0 ? "My Medications" : "Today's Medications"}>
        <View {...panResponder.panHandlers} className="gap-md">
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

      <View className="mb-lg">
        <PrimaryButton
          accessibilityLabel="Add medication"
          label="Add Medication"
          leadingIcon={<PlusIcon size={sizing["icon-sm"]} color={colors.primary} />}
          onPress={() => router.push("/medications/add")}
          variant="secondary"
        />
      </View>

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
  boxShadow: shadows.section
};
