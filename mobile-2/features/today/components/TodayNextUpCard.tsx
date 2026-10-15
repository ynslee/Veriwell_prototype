import { Pressable, Text, View } from "react-native";

import { colors } from "../../../constants/theme";

interface TodayNextUpCardProps {
  onPress: () => void;
}

export function TodayNextUpCard({ onPress }: TodayNextUpCardProps) {
  return (
    <Pressable
      accessibilityLabel="View lunch reminder"
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center gap-md min-h-[70px] mb-md rounded-md border border-mock-border bg-mock-surface p-md opacity-[0.72]"
      style={({ pressed }) => [cardShadow, pressed && { backgroundColor: colors.surfaceMuted }]}
    >
      <View className="relative h-[28px] w-[28px] items-center justify-center rounded-[14px] border-2 border-text-muted">
        <View className="absolute left-[12px] top-[5px] h-[8px] w-[2px] rounded-[2px] bg-text-muted" />
        <View className="absolute left-[12px] top-[12px] h-[2px] w-[7px] rounded-[2px] bg-text-muted" />
      </View>
      <View className="flex-1">
        <Text className="mb-xs text-[16px] font-extrabold text-text">Next up</Text>
        <Text className="text-[14px] font-semibold text-text-muted">Lunch reminder</Text>
      </View>
      <Text className="text-[14px] font-bold text-text-muted">in 45 min</Text>
      <Text className="text-[24px] font-bold text-disabled">{">"}</Text>
    </Pressable>
  );
}

const cardShadow = {
  elevation: 3,
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.07,
  shadowRadius: 16
};
