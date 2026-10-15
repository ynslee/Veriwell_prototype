import { Pressable, Text, View } from "react-native";

import { colors } from "../../../constants/theme";

interface TodayInsightCardProps {
  onPress: () => void;
}

export function TodayInsightCard({ onPress }: TodayInsightCardProps) {
  return (
    <View
      className="flex-row items-center gap-md rounded-md border border-placeholder-border bg-placeholder-surface p-lg opacity-[0.72]"
      style={cardShadow}
    >
      <View className="flex-1">
        <Text className="mb-md text-[17px] font-black text-text">AI Insight</Text>
        <Text className="mb-md text-[16px] font-bold leading-[24px] text-text">
          Your glucose tends to rise after high-carb lunches. A 10-15 min walk
          after eating may help.
        </Text>
        <Pressable
          accessibilityLabel="Open coach"
          accessibilityRole="button"
          onPress={onPress}
          className="min-h-[38px] flex-row items-center gap-sm self-start rounded-pill border border-border px-md"
        >
          <Text className="text-[14px] font-extrabold text-primary">View in Coach</Text>
          <Text className="text-[18px] font-extrabold text-primary">{">"}</Text>
        </Pressable>
      </View>
      <View className="relative h-[60px] w-[60px] items-center justify-center rounded-[30px] bg-surface">
        <View className="absolute right-[8px] top-[14px] h-[6px] w-[6px] rounded-[3px] bg-orange" />
        <View className="absolute bottom-[14px] left-[11px] h-[4px] w-[4px] rounded-[2px] bg-orange" />
        <View className="h-[36px] w-[36px] rounded-[18px] bg-purple opacity-[0.72]" />
      </View>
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
