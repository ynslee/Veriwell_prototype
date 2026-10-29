import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation(["medications"]);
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
    Alert.alert(label, t("medications:screen.comingSoonMessage"));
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
        <Text variant="caption" weight="black" tone="primary" className="mb-sm">{t("medications:screen.eyebrow")}</Text>
        <Text variant="headline" weight="black" className="mb-sm">{t("medications:screen.title")}</Text>
        <Text variant="small" weight="semibold" tone="muted">
          {t("medications:screen.description")}</Text>
      </View>

      {nextReminder && nextReminderMedication ? (
        <Pressable
          accessibilityLabel={t("medications:screen.nextReminderLabel", { name: nextReminder.name, dose: nextReminder.dose, time: nextReminder.time })}
          accessibilityRole="button"
          onPress={() => openMedication(nextReminder.medicationId)}
          className="mb-lg flex-row flex-wrap items-center gap-lg rounded-md border border-border bg-surface p-lg"
          style={({ pressed }) => [cardShadow, { borderWidth: StyleSheet.hairlineWidth }, pressed && { backgroundColor: colors.surfaceMuted }]}
        >
          <View className="size-avatar-lg shrink-0 items-center justify-center rounded-full bg-surface-muted">
            <ClockGlyph />
          </View>
          <View className="min-w-0 flex-1 basis-1/2 gap-xs">
            <Text variant="section-title" weight="black">{t("medications:screen.nextReminderHeading")}</Text>
            <Text variant="small" weight="bold" tone="muted">
              {t("medications:screen.nextReminderDescription", { name: nextReminderMedication.name, dose: nextReminder.dose, time: nextReminder.time })}
            </Text>
          </View>
        </Pressable>
      ) : null}

      <SectionCard title={sectionPage === 0 ? t("medications:screen.catalogHeading") : t("medications:details.todayHeading")}>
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
          accessibilityLabel={t("medications:screen.addLabel")}
          label={t("medications:screen.addButton")}
          leadingIcon={<PlusIcon size={sizing["icon-sm"]} color={colors.primary} />}
          onPress={() => router.push("/medications/add")}
          variant="secondary"
        />
      </View>

      <ActionRow
        accentColor={colors.primary}
        icon={<ClockGlyph />}
        label={t("medications:screen.historyButton")}
        onPress={() => showComingSoon(t("medications:screen.historyAlertTitle"))}
      />
      <ActionRow
        accentColor={colors.purple}
        icon={<SyringeGlyph color={colors.purple} />}
        label={t("medications:screen.insulinToolsButton")}
        onPress={() => showComingSoon(t("medications:screen.insulinToolsAlertTitle"))}
      />
    </ScreenContainer>
  );
}

const cardShadow = {
  boxShadow: shadows.section
};
