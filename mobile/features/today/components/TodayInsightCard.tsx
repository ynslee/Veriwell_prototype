import { Pressable, Text, View } from "react-native";
import { CaretRightIcon, SparkleIcon } from "phosphor-react-native";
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
          <CaretRightIcon size={18} color={colors.primary} />
        </Pressable>
      </View>
      <View className="relative h-[60px] w-[60px] items-center justify-center rounded-[30px] bg-surface">
        <SparkleIcon size={36} color={colors.purple} />
      </View>
    </View>
  );
}

const cardShadow = {
  boxShadow: "0px 8px 16px rgba(16, 24, 40, 0.07)"
};
