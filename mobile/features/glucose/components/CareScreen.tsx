import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BellIcon } from "phosphor-react-native";

import { DetailRow, ToggleRow } from "./CareSettingRows";
import { CareSettingsSection } from "./CareSettingsSection";
import { GlucoseUnitSelector } from "./GlucoseUnitSelector";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { colors } from "../../../constants/theme";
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
        <Text className="mb-sm text-[13px] font-black text-primary">CARE PLAN</Text>
        <Text className="mb-sm text-[30px] font-black text-text">Settings</Text>
        <Text className="text-base font-semibold leading-[23px] text-text-muted">
          Choose what VeriWell should help you track in this prototype.
        </Text>
      </View>

      <View className="mb-xl flex-row items-center gap-lg rounded-md border border-placeholder-border bg-placeholder-surface p-lg opacity-[0.72]" style={[cardShadow, { borderWidth: StyleSheet.hairlineWidth }]}>
        <View className="relative h-[60px] w-[60px] items-center justify-center rounded-full bg-[#ECFDF3]">
          <AppIcon name="care-team" size={32} color="#2FC3B4" />
        </View>
        <View className="flex-1 gap-sm">
          <Text className="text-[18px] font-black text-text">Care plan setup</Text>
          <Text className="text-[15px] font-semibold leading-[22px] text-text-muted">
            Glucose is active. Other areas are ready as settings placeholders.
          </Text>
        </View>
      </View>

      <CareSettingsSection title="Daily settings">
        <ToggleRow
          accentColor={colors.primary}
          enabled={notificationsEnabled}
          icon={<BellIcon size={24} color={colors.primary} />}
          label="Notifications"
          onToggle={setNotificationsEnabled}
          status={notificationsEnabled ? "On" : "Off"}
          subtitle="Daily summary and gentle check-in prompts"
          tone="placeholder"
        />
        <ToggleRow
          accentColor={colors.accent}
          enabled={glucoseRemindersEnabled}
          icon={<AppIcon name="glucose" size={24} color={colors.accent} />}
          label="Blood sugar"
          onToggle={setGlucoseRemindersEnabled}
          status="mmol/L"
          subtitle="Default unit, glucose reminders, and manual entry preferences"
          tone="placeholder"
        />
      </CareSettingsSection>

      <CareSettingsSection title="Glucose units">
        <View className="gap-md p-lg">
          <Text className="text-[14px] font-semibold leading-[20px] text-text-muted">Preferred unit for entry, Home, History, and charts.</Text>
          <GlucoseUnitSelector value={preferredUnit} onChange={setPreferredUnit} />
          <Text className="text-[14px] font-semibold leading-[20px] text-text-muted">Target: {formatGlucoseTarget(preferredUnit, target)}.</Text>
          {preferenceError ? <Text accessibilityLiveRegion="polite" className="text-[14px] font-semibold leading-[20px] text-text-muted">{preferenceError}</Text> : null}
        </View>
      </CareSettingsSection>

      <CareSettingsSection title="Glucose target">
        <DetailRow
          accentColor={colors.accent}
          icon={<AppIcon name="target-range" size={24} color={colors.accent} />}
          label="Target range"
          status="Edit"
          subtitle={`${formatGlucoseTarget(preferredUnit, target)} · ${targetSource === "user" ? "Set by you" : "Suggested range"}`}
          onPress={() => router.push("/glucose/target")}
        />
        <View className="gap-sm p-lg">
          <Text accessibilityLiveRegion="polite" className="text-[14px] font-semibold leading-[20px] text-text-muted">
            {syncStatus === "local-only" ? "Saved on this device. Backend not connected." :
              syncStatus === "pending" ? "Saving glucose settings…" :
              syncStatus === "synced" ? "Saved and synced." :
              "Saved on this device. Backend sync failed."}
          </Text>
          {syncStatus === "sync-error" ? (
            <Pressable accessibilityRole="button" onPress={() => { void retrySettingsSync().catch(() => undefined); }}>
              <Text className="text-base font-black text-text">Retry sync</Text>
            </Pressable>
          ) : null}
        </View>
      </CareSettingsSection>

      <CareSettingsSection title="Tracking areas">
        <ToggleRow
          accentColor={colors.orange}
          enabled={mealTrackingEnabled}
          icon={<AppIcon name="meal" size={24} color={colors.orange} />}
          label="Meals and foods"
          onToggle={setMealTrackingEnabled}
          status={mealTrackingEnabled ? "On" : "Later"}
          subtitle="Meal, snack, and food logging preferences"
          tone="placeholder"
        />
        <DetailRow
          accentColor={colors.purple}
          icon={<AppIcon name="medication" size={24} color={colors.purple} />}
          label="Medications"
          onPress={() => router.push("/medications")}
          status="Open"
          subtitle="Medication schedule, dose reminders, and logging"
          tone="mock"
        />
        <ToggleRow
          accentColor="#2E90FA"
          enabled={activityTrackingEnabled}
          icon={<AppIcon name="activity" size={24} color="#2E90FA" />}
          label="Activity"
          onToggle={setActivityTrackingEnabled}
          status={activityTrackingEnabled ? "On" : "Later"}
          subtitle="Steps, movement, and exercise tracking preferences"
          tone="placeholder"
        />
      </CareSettingsSection>

      <CareSettingsSection title="Connections">
        <DetailRow
          accentColor="#2FC3B4"
          icon={<AppIcon name="glucose-meter" size={24} color="#2FC3B4" />}
          label="Device connections"
          status="Not connected"
          subtitle="Glucose meters, wearables, and health platforms"
          tone="placeholder"
        />
      </CareSettingsSection>

      {/* TODO: make sure there is no weird race-condition with the sign out button display */}
      {onSignOut ? <Pressable accessibilityRole="button" onPress={onSignOut} className="mb-xl min-h-[48px] items-center justify-center rounded-md border border-border bg-surface">
        <Text className="text-base font-bold text-text">Sign out</Text>
      </Pressable> : null}
    </ScreenContainer>
  );
}

const cardShadow = {
  boxShadow: "0px 8px 18px rgba(16, 24, 40, 0.08)"
};
