import { StyleSheet, View, type ColorValue } from "react-native";
import {
  HouseIcon,
  ChartBarIcon,
  PlusIcon,
  ChatCircleDotsIcon,
} from "phosphor-react-native";
import { colors } from "../constants/theme";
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
  care: ({ size = 24, color }: { size?: number; color?: string }) => (
    <CareTeam width={size} height={size} color={color} />
  ),
};

export function TabIcon({ color, focused, name }: TabIconProps) {
  if (name === "add") {
    return (
      <View style={styles.addCircle}>
        <PlusIcon
          size={32}
          color={colors.surface}
          weight="regular"
        />
      </View>
    );
  }

  const SelectedIcon = tabIcons[name];
  const iconColor = focused ? colors.surface : color;

  return (
    <View style={[styles.iconShell, focused && styles.focusedShell]}>
      <SelectedIcon
        size={22}
        color={String(iconColor)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  iconShell: {
    alignItems: "center",
    height: 30,
    justifyContent: "center",
    width: 30
  },
  focusedShell: {
    backgroundColor: colors.primary,
    borderRadius: 15
  },
  addCircle: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: 27,
    height: 54,
    justifyContent: "center",
    marginBottom: 18,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.26,
    shadowRadius: 16,
    width: 54
  },
});
