import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { DetailRow, ToggleRow } from "./CareSettingRows";
import { CareSettingsSection } from "./CareSettingsSection";
import { GlucoseUnitSelector } from "./GlucoseUnitSelector";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { colors, radii, spacing } from "../../../constants/theme";

export function CareScreen() {
  const { preferredUnit, setPreferredUnit, preferenceError, target, targetSource, syncStatus, retrySettingsSync } = useGlucose();
  const router = useGlucoseNavigation();
  const { formatGlucoseTarget } = useGlucoseView();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [glucoseRemindersEnabled, setGlucoseRemindersEnabled] = useState(true);
  const [mealTrackingEnabled, setMealTrackingEnabled] = useState(false);
  const [activityTrackingEnabled, setActivityTrackingEnabled] = useState(false);

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>CARE PLAN</Text>
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.subtitle}>
          Choose what VeriWell should help you track in this prototype.
        </Text>
      </View>

      <View style={[styles.summaryCard, styles.placeholderSummary]}>
        <View style={styles.summaryIcon}>
          <View style={styles.heartLeft} />
          <View style={styles.heartRight} />
          <View style={styles.heartPoint} />
        </View>
        <View style={styles.summaryCopy}>
          <Text style={styles.summaryTitle}>Care plan setup</Text>
          <Text style={styles.summaryText}>
            Glucose is active. Other areas are ready as settings placeholders.
          </Text>
        </View>
      </View>

      <CareSettingsSection title="Daily settings">
        <ToggleRow
          accentColor={colors.primary}
          enabled={notificationsEnabled}
          icon="!"
          label="Notifications"
          onToggle={setNotificationsEnabled}
          status={notificationsEnabled ? "On" : "Off"}
          subtitle="Daily summary and gentle check-in prompts"
          tone="placeholder"
        />
        <ToggleRow
          accentColor={colors.accent}
          enabled={glucoseRemindersEnabled}
          icon="G"
          label="Blood sugar"
          onToggle={setGlucoseRemindersEnabled}
          status="mmol/L"
          subtitle="Default unit, glucose reminders, and manual entry preferences"
          tone="placeholder"
        />
      </CareSettingsSection>

      <CareSettingsSection title="Glucose units">
        <View style={{ padding: spacing.lg, gap: spacing.md }}>
          <Text style={styles.settingSubtitle}>Preferred unit for entry, Home, History, and charts.</Text>
          <GlucoseUnitSelector value={preferredUnit} onChange={setPreferredUnit} />
          <Text style={styles.settingSubtitle}>Target: {formatGlucoseTarget(preferredUnit, target)}.</Text>
          {preferenceError ? <Text accessibilityLiveRegion="polite" style={styles.settingSubtitle}>{preferenceError}</Text> : null}
        </View>
      </CareSettingsSection>

      <CareSettingsSection title="Glucose target">
        <DetailRow
          accentColor={colors.accent}
          icon="G"
          label="Target range"
          status="Edit"
          subtitle={`${formatGlucoseTarget(preferredUnit, target)} · ${targetSource === "user" ? "Set by you" : "Suggested range"}`}
          onPress={() => router.push("/glucose/target")}
        />
        <View style={{ padding: spacing.lg, gap: spacing.sm }}>
          <Text accessibilityLiveRegion="polite" style={styles.settingSubtitle}>
            {syncStatus === "local-only" ? "Saved on this device. Backend not connected." :
              syncStatus === "pending" ? "Saving glucose settings…" :
              syncStatus === "synced" ? "Saved and synced." :
              "Saved on this device. Backend sync failed."}
          </Text>
          {syncStatus === "sync-error" ? (
            <Pressable accessibilityRole="button" onPress={() => { void retrySettingsSync().catch(() => undefined); }}>
              <Text style={styles.settingLabel}>Retry sync</Text>
            </Pressable>
          ) : null}
        </View>
      </CareSettingsSection>

      <CareSettingsSection title="Tracking areas">
        <ToggleRow
          accentColor={colors.orange}
          enabled={mealTrackingEnabled}
          icon="M"
          label="Meals and foods"
          onToggle={setMealTrackingEnabled}
          status={mealTrackingEnabled ? "On" : "Later"}
          subtitle="Meal, snack, and food logging preferences"
          tone="placeholder"
        />
        <DetailRow
          accentColor={colors.purple}
          icon="Rx"
          label="Medications"
          onPress={() => router.push("/medications")}
          status="Open"
          subtitle="Medication schedule, dose reminders, and logging"
          tone="mock"
        />
        <ToggleRow
          accentColor="#2E90FA"
          enabled={activityTrackingEnabled}
          icon="A"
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
          icon="D"
          label="Device connections"
          status="Not connected"
          subtitle="Glucose meters, wearables, and health platforms"
          tone="placeholder"
        />
      </CareSettingsSection>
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
  summaryCard: {
    ...cardShadow,
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.lg,
    marginBottom: spacing.xl,
    padding: spacing.lg
  },
  placeholderSummary: {
    backgroundColor: colors.placeholderSurface,
    borderColor: colors.placeholderBorder,
    opacity: 0.72
  },
  summaryIcon: {
    alignItems: "center",
    backgroundColor: "#ECFDF3",
    borderRadius: 30,
    height: 60,
    justifyContent: "center",
    position: "relative",
    width: 60
  },
  heartLeft: {
    backgroundColor: "#2FC3B4",
    borderRadius: 9,
    height: 18,
    left: 19,
    position: "absolute",
    top: 19,
    transform: [{ rotate: "-38deg" }],
    width: 14
  },
  heartRight: {
    backgroundColor: "#2FC3B4",
    borderRadius: 9,
    height: 18,
    position: "absolute",
    right: 19,
    top: 19,
    transform: [{ rotate: "38deg" }],
    width: 14
  },
  heartPoint: {
    backgroundColor: "#2FC3B4",
    height: 15,
    left: 23,
    position: "absolute",
    top: 27,
    transform: [{ rotate: "45deg" }],
    width: 15
  },
  summaryCopy: {
    flex: 1,
    gap: spacing.sm
  },
  summaryTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "900"
  },
  summaryText: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 22
  },
  settingLabel: {
    color: colors.text,
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "900"
  },
  settingSubtitle: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20
  }
});
