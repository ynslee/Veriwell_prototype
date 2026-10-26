import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { BellIcon } from "phosphor-react-native";

import { DetailRow, ToggleRow } from "./CareSettingRows";
import { CareSettingsSection } from "./CareSettingsSection";
import { GlucoseUnitSelector } from "./GlucoseUnitSelector";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";
import { TimeFormatSetting } from "../../../components/TimeFormatSetting";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { Text } from "../../../components/ui/Text";
import { colors, shadows, sizing } from "../../../constants/tokens";
import AppIcon from "../../../components/icons/AppIcon";

export function CareScreen({ onSignOut }: { onSignOut?: () => void }) {
  const { preferredUnit, setPreferredUnit, preferenceError, target, targetSource, syncStatus, retrySettingsSync } = useGlucose();
  const router = useGlucoseNavigation();
  const { formatGlucoseTarget } = useGlucoseView();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [glucoseRemindersEnabled, setGlucoseRemindersEnabled] = useState(true);
  const [mealTrackingEnabled, setMealTrackingEnabled] = useState(false);
  const [activityTrackingEnabled, setActivityTrackingEnabled] = useState(false);

  return (
    <ScreenContainer>
      <View className="mb-xl">
        <Text variant="caption" weight="black" tone="primary" className="mb-sm">CARE PLAN</Text>
        <Text variant="headline" className="mb-sm">Settings</Text>
        <Text variant="small" weight="semibold" tone="muted">
          Choose what VeriWell should help you track in this prototype.
        </Text>
      </View>

      <View className="mb-xl flex-row flex-wrap items-center gap-lg rounded-md border border-placeholder-border bg-placeholder-surface p-lg opacity-mock" style={[cardShadow, { borderWidth: StyleSheet.hairlineWidth }]}>
        <View className="size-avatar-xl shrink-0 items-center justify-center rounded-full bg-mock-surface">
          <AppIcon name="care-team" size={sizing["icon-xl"]} color={colors.careTeam} />
        </View>
        <View className="min-w-0 flex-1 basis-1/2 gap-sm">
          <Text variant="section-title" weight="black">Care plan setup</Text>
          <Text variant="body" weight="semibold" tone="muted">
            Glucose is active. Other areas are ready as settings placeholders.
          </Text>
        </View>
      </View>

      <CareSettingsSection title="Daily settings">
        <ToggleRow
          accentColor={colors.primary}
          enabled={notificationsEnabled}
          icon={<BellIcon size={sizing["icon-md"]} color={colors.primary} />}
          label="Notifications"
          onToggle={setNotificationsEnabled}
          status={notificationsEnabled ? "On" : "Off"}
          subtitle="Daily summary and gentle check-in prompts"
          tone="placeholder"
        />
        <ToggleRow
          accentColor={colors.accent}
          enabled={glucoseRemindersEnabled}
          icon={<AppIcon name="glucose" size={sizing["icon-md"]} color={colors.accent} />}
          label="Blood sugar"
          onToggle={setGlucoseRemindersEnabled}
          status="mmol/L"
          subtitle="Default unit, glucose reminders, and manual entry preferences"
          tone="placeholder"
        />
      </CareSettingsSection>

      <CareSettingsSection title="Time format">
        <TimeFormatSetting />
      </CareSettingsSection>

      <CareSettingsSection title="Glucose units">
        <View className="gap-md p-lg">
          <Text variant="small" weight="semibold" tone="muted">Preferred unit for entry, Home, History, and charts.</Text>
          <GlucoseUnitSelector value={preferredUnit} onChange={setPreferredUnit} />
          <Text variant="small" weight="semibold" tone="muted">Target: {formatGlucoseTarget(preferredUnit, target)}.</Text>
          {preferenceError ? <Text accessibilityLiveRegion="polite" variant="small" weight="semibold" tone="muted">{preferenceError}</Text> : null}
        </View>
      </CareSettingsSection>

      <CareSettingsSection title="Glucose target">
        <DetailRow
          accentColor={colors.accent}
          icon={<AppIcon name="target-range" size={sizing["icon-md"]} color={colors.accent} />}
          label="Target range"
          status="Edit"
          subtitle={`${formatGlucoseTarget(preferredUnit, target)} · ${targetSource === "user" ? "Set by you" : "Suggested range"}`}
          onPress={() => router.push("/glucose/target")}
        />
        <View className="gap-sm p-lg">
          <Text accessibilityLiveRegion="polite" variant="small" weight="semibold" tone="muted">
            {syncStatus === "local-only" ? "Saved on this device. Backend not connected." :
              syncStatus === "pending" ? "Saving glucose settings…" :
              syncStatus === "synced" ? "Saved and synced." :
              "Saved on this device. Backend sync failed."}
          </Text>
          {syncStatus === "sync-error" ? (
            <Pressable accessibilityRole="button" onPress={() => { void retrySettingsSync().catch(() => undefined); }} className="min-h-touch-compact justify-center">
              <Text variant="small" weight="black" constrained>Retry sync</Text>
            </Pressable>
          ) : null}
        </View>
      </CareSettingsSection>

      <CareSettingsSection title="Tracking areas">
        <ToggleRow
          accentColor={colors.orange}
          enabled={mealTrackingEnabled}
          icon={<AppIcon name="meal" size={sizing["icon-md"]} color={colors.orange} />}
          label="Meals and foods"
          onToggle={setMealTrackingEnabled}
          status={mealTrackingEnabled ? "On" : "Later"}
          subtitle="Meal, snack, and food logging preferences"
          tone="placeholder"
        />
        <DetailRow
          accentColor={colors.purple}
          icon={<AppIcon name="medication" size={sizing["icon-md"]} color={colors.purple} />}
          label="Medications"
          onPress={() => router.push("/medications")}
          status="Open"
          subtitle="Medication schedule, dose reminders, and logging"
          tone="mock"
        />
        <ToggleRow
          accentColor={colors.activity}
          enabled={activityTrackingEnabled}
          icon={<AppIcon name="activity" size={sizing["icon-md"]} color={colors.activity} />}
          label="Activity"
          onToggle={setActivityTrackingEnabled}
          status={activityTrackingEnabled ? "On" : "Later"}
          subtitle="Steps, movement, and exercise tracking preferences"
          tone="placeholder"
        />
      </CareSettingsSection>

      <CareSettingsSection title="Connections">
        <DetailRow
          accentColor={colors.careTeam}
          icon={<AppIcon name="glucose-meter" size={sizing["icon-md"]} color={colors.careTeam} />}
          label="Device connections"
          status="Not connected"
          subtitle="Glucose meters, wearables, and health platforms"
          tone="placeholder"
        />
      </CareSettingsSection>

      {/* TODO: make sure there is no weird race-condition with the sign out button display */}
      {onSignOut ? <Pressable accessibilityRole="button" onPress={onSignOut} className="mb-xl min-h-touch items-center justify-center rounded-md border border-border bg-surface px-lg py-sm">
        <Text variant="small" weight="bold" constrained className="text-center">Sign out</Text>
      </Pressable> : null}
    </ScreenContainer>
  );
}

const cardShadow = {
  boxShadow: shadows.section
};
