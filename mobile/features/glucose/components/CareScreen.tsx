import { DailyCarbohydrateLimitSetting } from "../../today";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { BellIcon } from "phosphor-react-native";

import { DetailRow, ToggleRow } from "./CareSettingRows";
import { CareSettingsSection } from "./CareSettingsSection";
import { GlucoseUnitSelector } from "./GlucoseUnitSelector";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";
import { TimeFormatSetting } from "../../../components/TimeFormatSetting";
import { LanguageSetting } from "../../../components/LanguageSetting";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { Text } from "../../../components/ui/Text";
import { colors, shadows, sizing } from "../../../constants/tokens";
import AppIcon from "../../../components/icons/AppIcon";
import { TelemetrySetting } from "../../../src/telemetry/TelemetrySetting";

export function CareScreen({ onSignOut }: { onSignOut?: () => void }) {
  const { t } = useTranslation(["settings"]);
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
        <Text variant="caption" weight="black" tone="primary" className="mb-sm">{t("settings:screen.eyebrow")}</Text>
        <Text variant="headline" className="mb-sm">{t("settings:screen.title")}</Text>
        <Text variant="small" weight="semibold" tone="muted">
          {t("settings:screen.description")}</Text>
      </View>

      <View className="mb-xl flex-row flex-wrap items-center gap-lg rounded-md border border-placeholder-border bg-placeholder-surface p-lg opacity-mock" style={[cardShadow, { borderWidth: StyleSheet.hairlineWidth }]}>
        <View className="size-avatar-xl shrink-0 items-center justify-center rounded-full bg-mock-surface">
          <AppIcon name="care-team" size={sizing["icon-xl"]} color={colors.careTeam} />
        </View>
        <View className="min-w-0 flex-1 basis-1/2 gap-sm">
          <Text variant="section-title" weight="black">{t("settings:screen.setupHeading")}</Text>
          <Text variant="body" weight="semibold" tone="muted">
            {t("settings:screen.setupDescription")}</Text>
        </View>
      </View>

      <CareSettingsSection title={t("settings:screen.dailyHeading")}>
        <ToggleRow
          accentColor={colors.primary}
          enabled={notificationsEnabled}
          icon={<BellIcon size={sizing["icon-md"]} color={colors.primary} />}
          label={t("settings:screen.notificationsLabel")}
          onToggle={setNotificationsEnabled}
          status={notificationsEnabled ? t("settings:screen.enabledStatus") : t("settings:screen.disabledStatus")}
          subtitle={t("settings:screen.notificationsDescription")}
          tone="placeholder"
        />
        <ToggleRow
          accentColor={colors.accent}
          enabled={glucoseRemindersEnabled}
          icon={<AppIcon name="glucose" size={sizing["icon-md"]} color={colors.accent} />}
          label={t("settings:screen.glucoseLabel")}
          onToggle={setGlucoseRemindersEnabled}
          status="mmol/L"
          subtitle={t("settings:screen.glucoseDescription")}
          tone="placeholder"
        />
      </CareSettingsSection>

      <LanguageSetting />
      <TelemetrySetting />

      <DailyCarbohydrateLimitSetting />

      <CareSettingsSection title={t("settings:screen.timeFormatHeading")}>
        <TimeFormatSetting />
      </CareSettingsSection>

      <CareSettingsSection title={t("settings:screen.unitsHeading")}>
        <View className="gap-md p-lg">
          <Text variant="small" weight="semibold" tone="muted">{t("settings:screen.unitsDescription")}</Text>
          <GlucoseUnitSelector value={preferredUnit} onChange={setPreferredUnit} />
          <Text variant="small" weight="semibold" tone="muted">{t("settings:screen.targetSummary", { range: formatGlucoseTarget(preferredUnit, target) })}</Text>
          {preferenceError ? <Text accessibilityLiveRegion="polite" variant="small" weight="semibold" tone="muted">{preferenceError}</Text> : null}
        </View>
      </CareSettingsSection>

      <CareSettingsSection title={t("settings:screen.targetHeading")}>
        <DetailRow
          accentColor={colors.accent}
          icon={<AppIcon name="target-range" size={sizing["icon-md"]} color={colors.accent} />}
          label={t("settings:screen.targetLabel")}
          status={t("settings:screen.editTargetAction")}
          subtitle={targetSource === "user" ? t("settings:screen.userTargetDescription", { range: formatGlucoseTarget(preferredUnit, target) }) : t("settings:screen.suggestedTargetDescription", { range: formatGlucoseTarget(preferredUnit, target) })}
          onPress={() => router.push("/glucose/target")}
        />
        <View className="gap-sm p-lg">
          <Text accessibilityLiveRegion="polite" variant="small" weight="semibold" tone="muted">
            {syncStatus === "local-only" ? t("settings:screen.localStatus") :
              syncStatus === "pending" ? t("settings:screen.savingStatus") :
              syncStatus === "synced" ? t("settings:screen.syncedStatus") :
              t("settings:screen.syncErrorStatus")}
          </Text>
          {syncStatus === "sync-error" ? (
            <Pressable accessibilityRole="button" onPress={() => { void retrySettingsSync().catch(() => undefined); }} className="min-h-touch-compact justify-center">
              <Text variant="small" weight="black" constrained>{t("settings:screen.retrySyncButton")}</Text>
            </Pressable>
          ) : null}
        </View>
      </CareSettingsSection>

      <CareSettingsSection title={t("settings:screen.trackingHeading")}>
        <ToggleRow
          accentColor={colors.orange}
          enabled={mealTrackingEnabled}
          icon={<AppIcon name="meal" size={sizing["icon-md"]} color={colors.orange} />}
          label={t("settings:screen.mealsLabel")}
          onToggle={setMealTrackingEnabled}
          status={mealTrackingEnabled ? t("settings:screen.enabledStatus") : t("settings:screen.futureStatus")}
          subtitle={t("settings:screen.mealsDescription")}
          tone="placeholder"
        />
        <DetailRow
          accentColor={colors.purple}
          icon={<AppIcon name="medication" size={sizing["icon-md"]} color={colors.purple} />}
          label={t("settings:screen.medicationsLabel")}
          onPress={() => router.push("/medications")}
          status={t("settings:screen.medicationsAction")}
          subtitle={t("settings:screen.medicationsDescription")}
          tone="mock"
        />
        <ToggleRow
          accentColor={colors.activity}
          enabled={activityTrackingEnabled}
          icon={<AppIcon name="activity" size={sizing["icon-md"]} color={colors.activity} />}
          label={t("settings:screen.activityLabel")}
          onToggle={setActivityTrackingEnabled}
          status={activityTrackingEnabled ? t("settings:screen.enabledStatus") : t("settings:screen.futureStatus")}
          subtitle={t("settings:screen.activityDescription")}
          tone="placeholder"
        />
      </CareSettingsSection>

      <CareSettingsSection title={t("settings:screen.connectionsHeading")}>
        <DetailRow
          accentColor={colors.careTeam}
          icon={<AppIcon name="glucose-meter" size={sizing["icon-md"]} color={colors.careTeam} />}
          label={t("settings:screen.devicesLabel")}
          status={t("settings:screen.disconnectedStatus")}
          subtitle={t("settings:screen.devicesDescription")}
          tone="placeholder"
        />
      </CareSettingsSection>

      {/* TODO: make sure there is no weird race-condition with the sign out button display */}
      {onSignOut ? <Pressable accessibilityRole="button" onPress={onSignOut} className="mb-xl min-h-touch items-center justify-center rounded-md border border-border bg-surface px-lg py-sm">
        <Text variant="small" weight="bold" constrained className="text-center">{t("settings:screen.signOutButton")}</Text>
      </Pressable> : null}
    </ScreenContainer>
  );
}

const cardShadow = {
  boxShadow: shadows.section
};
