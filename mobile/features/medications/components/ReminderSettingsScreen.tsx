import { useTranslation } from "react-i18next";
import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Text } from "../../../components/ui/Text";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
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
  const { t } = useTranslation(["medications","common"]);
  const router = useMedicationNavigation();
  const params = useMedicationRouteParams<{ id?: string | string[]; name?: string | string[] }>();
  const { getMedicationById } = useMedicationCatalog();
  const medication = getMedicationById(getParam(params.id));
  const name = medication?.name ?? getParam(params.name) ?? "Metformin 500mg";
  const [enabled, setEnabled] = useState(true);
  const [quickActions, setQuickActions] = useState(true);

  return (
    <ScreenContainer maxWidth="form">
      <MedicationScreenHeader onBack={() => router.back()} title={t("medications:reminders.title")} />

      <ToggleRow
        enabled={enabled}
        label={t("medications:reminders.enabledLabel")}
        onPress={() => setEnabled((current) => !current)}
      />

      <SectionCard title={t("medications:reminders.timesHeading")}>
        <ReminderTimeRow label={t("medications:reminders.morningLabel")} value="8:00 AM" />
        <ReminderTimeRow label={t("medications:reminders.eveningLabel")} value="8:00 PM" />
      </SectionCard>

      <SectionCard title={t("medications:reminders.previewHeading")}>
        <View className="rounded-md border border-primary p-md" style={{ borderWidth: StyleSheet.hairlineWidth }}>
          <View className="mb-md flex-row items-center gap-md">
            <ClockGlyph />
            <View className="min-w-0 flex-1 basis-1/3">
              <Text variant="body" weight="black" className="mb-xs">{t("medications:reminders.notificationTitle")}</Text>
              <Text variant="caption" weight="bold" tone="muted">{name}</Text>
            </View>
          </View>
          <View className="flex-row flex-wrap gap-sm">
            <PrimaryButton label={t("medications:reminders.takenButton")} onPress={() => {}} className="min-w-0 flex-1 basis-1/3" />
            <PrimaryButton
              label={t("medications:reminders.skipButton")}
              onPress={() => {}}
              className="min-w-0 flex-1 basis-1/3"
              variant="secondary"
            />
          </View>
        </View>
      </SectionCard>

      <ToggleRow
        enabled={quickActions}
        label={t("medications:reminders.quickActionsLabel")}
        onPress={() => setQuickActions((current) => !current)}
      />
      <Text variant="caption" weight="semibold" tone="muted" className="-mt-lg mb-xl">{t("medications:reminders.quickActionsHint")}</Text>

      <View className="flex-row flex-wrap gap-md">
        <PrimaryButton
          label={t("common:actions.save")}
          onPress={() => router.replace("/medications")}
          className="min-w-0 flex-1 basis-1/3"
        />
        <PrimaryButton
          label={t("common:actions.back")}
          onPress={() => router.back()}
          className="min-w-0 flex-1 basis-1/3"
          variant="secondary"
        />
      </View>
    </ScreenContainer>
  );
}

function ReminderTimeRow({ label, value }: { label: string; value: string }) {
  const { formatClockTime } = useTimePreferences();
  return (
    <View className="flex-row flex-wrap justify-between gap-sm border-b border-border py-md" style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>
      <Text variant="body" weight="extrabold" className="max-w-full shrink">{label}</Text>
      <Text variant="body" weight="black" className="max-w-full shrink">{formatClockTime(value)}</Text>
    </View>
  );
}
