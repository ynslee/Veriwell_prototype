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
  const router = useMedicationNavigation();
  const params = useMedicationRouteParams<{ id?: string | string[]; name?: string | string[] }>();
  const { getMedicationById } = useMedicationCatalog();
  const medication = getMedicationById(getParam(params.id));
  const name = medication?.name ?? getParam(params.name) ?? "Metformin 500mg";
  const [enabled, setEnabled] = useState(true);
  const [quickActions, setQuickActions] = useState(true);

  return (
    <ScreenContainer maxWidth="form">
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
        <View className="rounded-md border border-primary p-md" style={{ borderWidth: StyleSheet.hairlineWidth }}>
          <View className="mb-md flex-row items-center gap-md">
            <ClockGlyph />
            <View className="min-w-0 flex-1 basis-1/3">
              <Text variant="body" weight="black" className="mb-xs">Time to take your medication</Text>
              <Text variant="caption" weight="bold" tone="muted">{name}</Text>
            </View>
          </View>
          <View className="flex-row flex-wrap gap-sm">
            <PrimaryButton label="Mark as Taken" onPress={() => {}} className="min-w-0 flex-1 basis-1/3" />
            <PrimaryButton
              label="Skip"
              onPress={() => {}}
              className="min-w-0 flex-1 basis-1/3"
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
      <Text variant="caption" weight="semibold" tone="muted" className="-mt-lg mb-xl">Allow marking as taken from notification.</Text>

      <View className="flex-row flex-wrap gap-md">
        <PrimaryButton
          label="Save"
          onPress={() => router.replace("/medications")}
          className="min-w-0 flex-1 basis-1/3"
        />
        <PrimaryButton
          label="Back"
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
