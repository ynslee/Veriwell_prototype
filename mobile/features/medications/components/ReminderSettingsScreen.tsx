import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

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
        <View className="rounded-md border border-primary p-md" style={{ borderWidth: StyleSheet.hairlineWidth }}>
          <View className="mb-md flex-row items-center gap-md">
            <ClockGlyph />
            <View className="flex-1">
              <Text className="mb-xs text-[15px] font-black text-text">Time to take your medication</Text>
              <Text className="text-[13px] font-bold text-text-muted">{name}</Text>
            </View>
          </View>
          <View className="flex-row gap-sm">
            <PrimaryButton label="Mark as Taken" onPress={() => {}} className="min-h-[42px] flex-1" />
            <PrimaryButton
              label="Skip"
              onPress={() => {}}
              className="min-h-[42px] flex-1"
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
      <Text className="-mt-lg mb-xl text-[12px] font-semibold leading-[17px] text-text-muted">Allow marking as taken from notification.</Text>

      <View className="flex-row gap-md">
        <PrimaryButton
          label="Save"
          onPress={() => router.replace("/medications")}
          className="flex-1"
        />
        <PrimaryButton
          label="Back"
          onPress={() => router.back()}
          className="flex-1"
          variant="secondary"
        />
      </View>
    </ScreenContainer>
  );
}

function ReminderTimeRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between border-b border-border py-md" style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>
      <Text className="text-[15px] font-extrabold text-text">{label}</Text>
      <Text className="text-[15px] font-black text-text">{value}</Text>
    </View>
  );
}
