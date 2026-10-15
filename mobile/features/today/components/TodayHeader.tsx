import { Pressable, Text, View } from "react-native";
import { BellIcon, CaretDownIcon, CaretRightIcon, CaretUpIcon, ListIcon } from "phosphor-react-native";

import { colors } from "../../../constants/theme";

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
    <View className="z-10 flex-row items-center justify-between mb-lg pt-xs">
      <View className="flex-1 pr-md">
        <View className="relative z-20 self-start mb-md">
          <Pressable
            accessibilityLabel="Open health area menu"
            accessibilityRole="button"
            accessibilityState={{ expanded: isDashboardMenuOpen }}
            onPress={onToggleDashboardMenu}
            className="flex-row items-center gap-sm min-h-[36px] rounded-pill border border-border bg-surface px-md"
            style={({ pressed }) => pressed && { backgroundColor: colors.surfaceMuted }}
          >
            <ListIcon size={18} color={colors.primary} />
            <Text className="text-[14px] font-extrabold text-text">Health areas</Text>
            {isDashboardMenuOpen ? <CaretUpIcon size={16} color={colors.textMuted} /> : <CaretDownIcon size={16} color={colors.textMuted} />}
          </Pressable>

          {isDashboardMenuOpen ? (
            <View className="absolute left-0 top-[44px] z-30 min-w-[196px] overflow-hidden rounded-md border border-border bg-surface" style={cardShadow}>
              {dashboardMenuItems.map((item) => (
                <Pressable
                  accessibilityRole="menuitem"
                  key={item}
                  onPress={() => onSelectDashboardMenuItem(item)}
                  className={`flex-row items-center justify-between min-h-[44px] border-b border-border px-lg ${item !== "Medication" ? "opacity-[0.52]" : ""}`}
                  style={({ pressed }) => pressed && { backgroundColor: colors.surfaceMuted }}
                >
                  <Text className="text-[15px] font-extrabold text-text">{item}</Text>
                  {item === "Medication" ? <CaretRightIcon size={18} color={colors.disabled} /> : null}
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
        <Text className="mb-sm text-[27px] font-black text-text">Good morning, Alex</Text>
        <Text className="text-[16px] font-bold text-text-muted">Here is your summary for today.</Text>
      </View>

      <Pressable
        accessibilityLabel="Notifications"
        accessibilityRole="button"
        className="relative h-[44px] w-[44px] items-center justify-center opacity-[0.52]"
      >
        <BellIcon size={26} color={colors.textMuted} />
        <View className="absolute right-[8px] top-[7px] h-[13px] w-[13px] rounded-[7px] border-2 border-background bg-danger" />
      </Pressable>
    </View>
  );
}

const cardShadow = {
  boxShadow: "0px 8px 16px rgba(16, 24, 40, 0.07)"
};
