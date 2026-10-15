import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { colors, spacing } from "../../../constants/theme";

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

export function ToggleRow({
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

export function DetailRow({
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

const styles = StyleSheet.create({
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
