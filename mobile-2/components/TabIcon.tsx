import { Text, View, type ColorValue } from "react-native";

import { colors } from "../constants/theme";

type TabIconName = "home" | "review" | "add" | "coach" | "care";

interface TabIconProps {
  color: ColorValue;
  focused: boolean;
  name: TabIconName;
}

export function TabIcon({ color, focused, name }: TabIconProps) {
  if (name === "add") {
    return (
      <View className="mb-[18px] h-[54px] w-[54px] items-center justify-center rounded-[27px] bg-primary" style={addShadow}>
        <Text className="text-[34px] font-light leading-[38px] text-surface">+</Text>
      </View>
    );
  }

  const iconColor = focused ? colors.surface : color;

  return (
    <View className={`h-[30px] w-[30px] items-center justify-center ${focused ? "rounded-[15px] bg-primary" : ""}`}>
      {name === "home" ? <HomeGlyph color={iconColor} /> : null}
      {name === "review" ? <ReviewGlyph color={iconColor} /> : null}
      {name === "coach" ? <CoachGlyph color={iconColor} /> : null}
      {name === "care" ? <CareGlyph color={iconColor} /> : null}
    </View>
  );
}

function HomeGlyph({ color }: { color: ColorValue }) {
  return (
    <View className="relative h-[22px] w-[22px]">
      <View className="absolute left-[4px] top-[6px] h-[3px] w-[11px] rotate-[-38deg] rounded-[2px]" style={{ backgroundColor: color }} />
      <View className="absolute right-[4px] top-[6px] h-[3px] w-[11px] rotate-[38deg] rounded-[2px]" style={{ backgroundColor: color }} />
      <View className="absolute bottom-[2px] left-[5px] h-[12px] w-[12px] rounded-[3px] border-2" style={{ borderColor: color }} />
    </View>
  );
}

function ReviewGlyph({ color }: { color: ColorValue }) {
  return (
    <View className="h-[22px] w-[22px] flex-row items-end justify-center gap-[3px] pb-[2px]">
      <View className="h-[9px] w-[4px] rounded-[2px]" style={{ backgroundColor: color }} />
      <View className="h-[15px] w-[4px] rounded-[2px]" style={{ backgroundColor: color }} />
      <View className="h-[20px] w-[4px] rounded-[2px]" style={{ backgroundColor: color }} />
    </View>
  );
}

function CoachGlyph({ color }: { color: ColorValue }) {
  return (
    <View className="relative h-[22px] w-[22px]">
      <View className="absolute left-[10px] top-[1px] h-[5px] w-[2px] rounded-[2px]" style={{ backgroundColor: color }} />
      <View className="absolute left-[3px] top-[6px] h-[15px] w-[16px] flex-row items-center justify-center gap-[4px] rounded-[5px] border-2" style={{ borderColor: color }}>
        <View className="h-[3px] w-[3px] rounded-[2px]" style={{ backgroundColor: color }} />
        <View className="h-[3px] w-[3px] rounded-[2px]" style={{ backgroundColor: color }} />
      </View>
    </View>
  );
}

function CareGlyph({ color }: { color: ColorValue }) {
  return (
    <View className="relative h-[22px] w-[22px]">
      <View className="absolute left-[4px] top-[4px] h-[12px] w-[10px] rotate-[-38deg] rounded-[7px]" style={{ backgroundColor: color }} />
      <View className="absolute right-[4px] top-[4px] h-[12px] w-[10px] rotate-[38deg] rounded-[7px]" style={{ backgroundColor: color }} />
      <View className="absolute left-[6px] top-[9px] h-[10px] w-[10px] rotate-45" style={{ backgroundColor: color }} />
    </View>
  );
}

const addShadow = {
  shadowColor: colors.primary,
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.26,
  shadowRadius: 16,
  elevation: 3
};
