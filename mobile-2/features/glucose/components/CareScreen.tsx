import { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { GlucoseUnitSelector } from "./GlucoseUnitSelector";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { colors, radii, spacing } from "../../../constants/theme";

interface ToggleRowProps {
  accentColor: string;
  enabled: boolean;
  icon: string;
  label: string;
  onToggle: (enabled: boolean) => void;
  status?: string;
  subtitle: string;
  tone?: "mock" | "placeholder";
}

interface DetailRowProps {
  accentColor: string;
  icon: string;
  label: string;
  onPress?: () => void;
  status: string;
  subtitle: string;
  tone?: "mock" | "placeholder";
}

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

      <SettingsSection title="Daily settings">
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
      </SettingsSection>

      <SettingsSection title="Glucose units">
        <View style={{ padding: spacing.lg, gap: spacing.md }}>
          <Text style={styles.settingSubtitle}>Preferred unit for entry, Home, History, and charts.</Text>
          <GlucoseUnitSelector value={preferredUnit} onChange={setPreferredUnit} />
          <Text style={styles.settingSubtitle}>Target: {formatGlucoseTarget(preferredUnit, target)}.</Text>
          {preferenceError ? <Text accessibilityLiveRegion="polite" style={styles.settingSubtitle}>{preferenceError}</Text> : null}
        </View>
      </SettingsSection>

      <SettingsSection title="Glucose target">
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
      </SettingsSection>

      <SettingsSection title="Tracking areas">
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
      </SettingsSection>

      <SettingsSection title="Connections">
        <DetailRow
          accentColor="#2FC3B4"
          icon="D"
          label="Device connections"
          status="Not connected"
          subtitle="Glucose meters, wearables, and health platforms"
          tone="placeholder"
        />
      </SettingsSection>
    </ScreenContainer>
  );
}

function SettingsSection({
  children,
  title
}: {
  children: React.ReactNode;
  title: string;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

function ToggleRow({
  accentColor,
  enabled,
  icon,
  label,
  onToggle,
  status,
  subtitle,
  tone
}: ToggleRowProps) {
  return (
    <View style={[styles.settingRow, getToneStyle(tone)]}>
      <View style={[styles.settingIcon, { backgroundColor: `${accentColor}18` }]}>
        <Text style={[styles.settingIconText, { color: accentColor }]}>{icon}</Text>
      </View>

      <View style={styles.settingCopy}>
        <View style={styles.settingTitleRow}>
          <Text style={styles.settingLabel}>{label}</Text>
          {status ? <Text style={styles.statusText}>{status}</Text> : null}
        </View>
        <Text style={styles.settingSubtitle}>{subtitle}</Text>
      </View>

      <Switch
        accessibilityLabel={`${label} setting`}
        onValueChange={onToggle}
        thumbColor={colors.surface}
        trackColor={{
          false: colors.border,
          true: accentColor
        }}
        value={enabled}
      />
    </View>
  );
}

function DetailRow({
  accentColor,
  icon,
  label,
  onPress,
  status,
  subtitle,
  tone
}: DetailRowProps) {
  return (
    <Pressable
      accessibilityLabel={`${label}, ${status}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.settingRow,
        getToneStyle(tone),
        pressed && styles.pressedRow
      ]}
    >
      <View style={[styles.settingIcon, { backgroundColor: `${accentColor}18` }]}>
        <Text style={[styles.settingIconText, { color: accentColor }]}>{icon}</Text>
      </View>

      <View style={styles.settingCopy}>
        <View style={styles.settingTitleRow}>
          <Text style={styles.settingLabel}>{label}</Text>
          <Text style={styles.statusText}>{status}</Text>
        </View>
        <Text style={styles.settingSubtitle}>{subtitle}</Text>
      </View>

      <Text style={styles.rowArrow}>{">"}</Text>
    </Pressable>
  );
}

function getToneStyle(tone?: "mock" | "placeholder") {
  if (tone === "mock") {
    return styles.mockRow;
  }

  if (tone === "placeholder") {
    return styles.placeholderRow;
  }

  return undefined;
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
  section: {
    marginBottom: spacing.xl
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "900",
    marginBottom: spacing.md,
    paddingHorizontal: spacing.sm
  },
  sectionCard: {
    ...cardShadow,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden"
  },
  settingRow: {
    alignItems: "center",
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 86,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md
  },
  mockRow: {
    backgroundColor: colors.mockSurface,
    borderBottomColor: colors.mockBorder,
    opacity: 0.72
  },
  placeholderRow: {
    backgroundColor: colors.placeholderSurface,
    borderBottomColor: colors.placeholderBorder,
    opacity: 0.68
  },
  pressedRow: {
    backgroundColor: colors.surfaceMuted
  },
  settingIcon: {
    alignItems: "center",
    borderRadius: 21,
    height: 42,
    justifyContent: "center",
    width: 42
  },
  settingIconText: {
    fontSize: 14,
    fontWeight: "900"
  },
  settingCopy: {
    flex: 1,
    gap: spacing.xs
  },
  settingTitleRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    justifyContent: "space-between"
  },
  settingLabel: {
    color: colors.text,
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "900"
  },
  statusText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: "800"
  },
  settingSubtitle: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20
  },
  rowArrow: {
    color: colors.disabled,
    fontSize: 24,
    fontWeight: "700"
  }
});
