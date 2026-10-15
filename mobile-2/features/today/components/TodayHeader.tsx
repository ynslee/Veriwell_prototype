import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radii, spacing } from "../../../constants/theme";

const dashboardMenuItems = ["Glucose", "Meal", "Medication", "Fasting", "Activity"];

interface TodayHeaderProps {
  isDashboardMenuOpen: boolean;
  onSelectDashboardMenuItem: (item: string) => void;
  onToggleDashboardMenu: () => void;
}

export function TodayHeader({
  isDashboardMenuOpen,
  onSelectDashboardMenuItem,
  onToggleDashboardMenu
}: TodayHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.headerCopy}>
        <View style={styles.dashboardMenuWrap}>
          <Pressable
            accessibilityLabel="Open health area menu"
            accessibilityRole="button"
            accessibilityState={{ expanded: isDashboardMenuOpen }}
            onPress={onToggleDashboardMenu}
            style={({ pressed }) => [
              styles.dashboardMenuButton,
              pressed && styles.cardPressed
            ]}
          >
            <View style={styles.menuIcon}>
              <View style={styles.menuIconLine} />
              <View style={styles.menuIconLine} />
              <View style={styles.menuIconLine} />
            </View>
            <Text style={styles.dashboardMenuButtonText}>Health areas</Text>
            <Text style={styles.dashboardMenuChevron}>
              {isDashboardMenuOpen ? "^" : "v"}
            </Text>
          </Pressable>

          {isDashboardMenuOpen ? (
            <View style={styles.dashboardMenu}>
              {dashboardMenuItems.map((item) => (
                <Pressable
                  accessibilityRole="menuitem"
                  key={item}
                  onPress={() => onSelectDashboardMenuItem(item)}
                  style={({ pressed }) => [
                    styles.dashboardMenuItem,
                    item !== "Medication" && styles.misleadingControl,
                    pressed && styles.cardPressed
                  ]}
                >
                  <Text style={styles.dashboardMenuItemText}>{item}</Text>
                  {item === "Medication" ? (
                    <Text style={styles.dashboardMenuItemArrow}>{">"}</Text>
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
        <Text style={styles.greeting}>Good morning, Alex</Text>
        <Text style={styles.subtitle}>Here is your summary for today.</Text>
      </View>

      <Pressable
        accessibilityLabel="Notifications"
        accessibilityRole="button"
        style={styles.notificationButton}
      >
        <View style={styles.bellDome} />
        <View style={styles.bellBody} />
        <View style={styles.bellDot} />
        <View style={styles.notificationDot} />
      </Pressable>
    </View>
  );
}

const cardShadow = {
  elevation: 3,
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.07,
  shadowRadius: 16
};

const styles = StyleSheet.create({
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.lg,
    paddingTop: spacing.xs,
    zIndex: 10
  },
  headerCopy: {
    flex: 1,
    paddingRight: spacing.md
  },
  dashboardMenuWrap: {
    alignSelf: "flex-start",
    marginBottom: spacing.md,
    position: "relative",
    zIndex: 20
  },
  dashboardMenuButton: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 36,
    paddingHorizontal: spacing.md
  },
  menuIcon: {
    gap: 3,
    justifyContent: "center",
    width: 16
  },
  menuIconLine: {
    backgroundColor: colors.primary,
    borderRadius: 1,
    height: 2,
    width: 16
  },
  dashboardMenuButtonText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800"
  },
  dashboardMenuChevron: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: "900"
  },
  dashboardMenu: {
    ...cardShadow,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    left: 0,
    minWidth: 196,
    overflow: "hidden",
    position: "absolute",
    top: 44,
    zIndex: 30
  },
  dashboardMenuItem: {
    alignItems: "center",
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 44,
    paddingHorizontal: spacing.lg
  },
  dashboardMenuItemText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800"
  },
  dashboardMenuItemArrow: {
    color: colors.disabled,
    fontSize: 18,
    fontWeight: "800"
  },
  misleadingControl: {
    opacity: 0.52
  },
  greeting: {
    color: colors.text,
    fontSize: 27,
    fontWeight: "900",
    letterSpacing: 0,
    marginBottom: spacing.sm
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 16,
    fontWeight: "700"
  },
  notificationButton: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    position: "relative",
    width: 44,
    opacity: 0.52
  },
  bellDome: {
    borderColor: colors.textMuted,
    borderRadius: 8,
    borderTopWidth: 2,
    height: 12,
    width: 15
  },
  bellBody: {
    borderBottomColor: colors.textMuted,
    borderBottomWidth: 2,
    borderLeftColor: colors.textMuted,
    borderLeftWidth: 2,
    borderRightColor: colors.textMuted,
    borderRightWidth: 2,
    height: 13,
    marginTop: -2,
    width: 18
  },
  bellDot: {
    backgroundColor: colors.textMuted,
    borderRadius: 2,
    height: 4,
    marginTop: 1,
    width: 4
  },
  notificationDot: {
    backgroundColor: colors.danger,
    borderColor: colors.background,
    borderRadius: 7,
    borderWidth: 2,
    height: 13,
    position: "absolute",
    right: 8,
    top: 7,
    width: 13
  },
  cardPressed: {
    backgroundColor: colors.surfaceMuted
  }
});
