import { Pressable, Text, View } from "react-native";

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
            <View className="w-[16px] justify-center gap-[3px]">
              <View className="h-[2px] w-[16px] rounded-[1px] bg-primary" />
              <View className="h-[2px] w-[16px] rounded-[1px] bg-primary" />
              <View className="h-[2px] w-[16px] rounded-[1px] bg-primary" />
            </View>
            <Text className="text-[14px] font-extrabold text-text">Health areas</Text>
            <Text className="text-[13px] font-black text-text-muted">
              {isDashboardMenuOpen ? "^" : "v"}
            </Text>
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
                  {item === "Medication" ? (
                    <Text className="text-[18px] font-extrabold text-disabled">{">"}</Text>
                  ) : null}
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
        <View className="h-[12px] w-[15px] rounded-[8px] border-t-2 border-text-muted" />
        <View className="-mt-[2px] h-[13px] w-[18px] border-b-2 border-l-2 border-r-2 border-text-muted" />
        <View className="mt-[1px] h-[4px] w-[4px] rounded-[2px] bg-text-muted" />
        <View className="absolute right-[8px] top-[7px] h-[13px] w-[13px] rounded-[7px] border-2 border-background bg-danger" />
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
