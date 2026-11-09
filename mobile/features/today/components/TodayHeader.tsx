import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { BellIcon, CaretDownIcon, CaretRightIcon, CaretUpIcon, ListIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, shadows, sizing } from "../../../constants/tokens";

const dashboardMenuItems = [
  { id: "Glucose", labelKey: "today:areas.glucoseLabel", menuLabelKey: "today:areas.glucoseMenuLabel" },
  { id: "Meal", labelKey: "today:areas.mealLabel", menuLabelKey: "today:areas.mealMenuLabel" },
  { id: "Medication", labelKey: "today:areas.medicationLabel", menuLabelKey: "today:areas.medicationMenuLabel" },
  { id: "Fasting", labelKey: "today:areas.fastingLabel", menuLabelKey: "today:areas.fastingMenuLabel" },
  { id: "Activity", labelKey: "today:areas.activityLabel", menuLabelKey: "today:areas.activityMenuLabel" }
] as const;

interface TodayHeaderProps {
  greeting: string;
  isDashboardMenuOpen: boolean;
  onSelectDashboardMenuItem: (item: string) => void;
  onToggleDashboardMenu: () => void;
}

export function TodayHeader({
  greeting,
  isDashboardMenuOpen,
  onSelectDashboardMenuItem,
  onToggleDashboardMenu
}: TodayHeaderProps) {
  const { t } = useTranslation(["today"]);
  return (
    <View className="z-10 mb-lg flex-row items-center justify-between pt-xs">
      <View className="min-w-0 flex-1 pr-md">
        <View className="relative z-20 mb-md max-w-full self-start">
          <Pressable
            accessibilityLabel={t("today:header.openMenuLabel")}
            accessibilityRole="button"
            accessibilityState={{ expanded: isDashboardMenuOpen }}
            onPress={onToggleDashboardMenu}
            className="min-h-touch-compact max-w-full flex-row items-center gap-sm rounded-full border border-border bg-surface px-md py-sm"
            style={({ pressed }) => pressed && { backgroundColor: colors.surfaceMuted }}
          >
            <ListIcon size={sizing["icon-sm"]} color={colors.primary} />
            <Text variant="small" weight="extrabold" constrained className="min-w-0 shrink">{t("today:header.menuTitle")}</Text>
            {isDashboardMenuOpen ? <CaretUpIcon size={sizing["icon-xs"]} color={colors.textMuted} /> : <CaretDownIcon size={sizing["icon-xs"]} color={colors.textMuted} />}
          </Pressable>

          {isDashboardMenuOpen ? (
            <View accessibilityRole="menu" className="absolute left-0 top-full z-30 mt-sm w-full overflow-hidden rounded-md border border-border bg-surface" style={cardShadow}>
              {dashboardMenuItems.map(({ id: item, labelKey, menuLabelKey }) => (
                <Pressable
                  accessibilityRole="menuitem"
                  accessibilityLabel={t(menuLabelKey)}
                  key={item}
                  onPress={() => onSelectDashboardMenuItem(item)}
                  className={`min-h-touch-compact flex-row items-center justify-between gap-sm border-b border-border px-lg py-sm ${item !== "Medication" && item !== "Meal" ? "opacity-placeholder" : ""}`}
                  style={({ pressed }) => pressed && { backgroundColor: colors.surfaceMuted }}
                >
                  <Text variant="body" weight="extrabold" constrained className="min-w-0 flex-1">{t(labelKey)}</Text>
                  {item === "Medication" || item === "Meal" ? <CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} /> : null}
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
        <Text variant="page-title" weight="black" className="mb-sm">{greeting}</Text>
        <Text variant="body-lg" weight="bold" tone="muted">{t("today:header.description")}</Text>
      </View>

      <Pressable
        accessibilityLabel={t("today:header.notificationsLabel")}
        accessibilityRole="button"
        className="relative size-touch-compact shrink-0 items-center justify-center opacity-placeholder"
      >
        <BellIcon size={sizing["icon-lg"]} color={colors.textMuted} />
        <View className="absolute right-sm top-sm size-md rounded-full border-2 border-background bg-danger" />
      </Pressable>
    </View>
  );
}

const cardShadow = {
  boxShadow: shadows.card
};
