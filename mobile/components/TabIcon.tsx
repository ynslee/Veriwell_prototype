import { View, type ColorValue } from "react-native";
import {
  HouseIcon,
  ChartBarIcon,
  PlusIcon,
  ChatCircleDotsIcon,
} from "phosphor-react-native";
import { colors } from "../constants/theme";
import { shadows, sizing } from "../constants/tokens";
import CareTeam from "../assets/icons/care-team.svg";

type TabIconName = "home" | "review" | "add" | "coach" | "care";

interface TabIconProps {
  color: ColorValue;
  focused: boolean;
  name: TabIconName;
}

const tabIcons = {
  home: HouseIcon,
  review: ChartBarIcon,
  coach: ChatCircleDotsIcon,
  care: ({ size = sizing["icon-md"], color }: { size?: number; color?: string }) => (
    <CareTeam width={size} height={size} color={color} />
  ),
};

export function TabIcon({ color, focused, name }: TabIconProps) {
  if (name === "add") {
    return (
      <View className="size-button items-center justify-center rounded-pill bg-primary" style={{ boxShadow: shadows["floating-action"] }}>
        <PlusIcon
          size={sizing["icon-xl"]}
          color={colors.surface}
          weight="regular"
        />
      </View>
    );
  }

  const SelectedIcon = tabIcons[name];
  const iconColor = focused ? colors.surface : color;

  return (
    <View className="size-avatar-sm items-center justify-center">
      <View
        pointerEvents="none"
        className="absolute inset-0 z-0 bg-primary"
        style={{ borderRadius: sizing["avatar-sm"] / 2, opacity: focused ? 1 : 0 }}
      />
      <View className="relative z-10">
        <SelectedIcon
          size={sizing["icon-md"]}
          color={String(iconColor)}
        />
      </View>
    </View>
  );
}
