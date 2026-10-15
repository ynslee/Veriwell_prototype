import { Pressable, Text, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";

import { colors } from "../../../constants/theme";
import AppIcon from "../../../components/icons/AppIcon";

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
      <AppIcon name="reminder" size={28} color={colors.textMuted} />
      <View className="flex-1">
        <Text className="mb-xs text-[16px] font-extrabold text-text">Next up</Text>
        <Text className="text-[14px] font-semibold text-text-muted">Lunch reminder</Text>
      </View>
      <Text className="text-[14px] font-bold text-text-muted">in 45 min</Text>
      <CaretRightIcon size={20} color={colors.disabled} />
    </Pressable>
  );
}

const cardShadow = {
  boxShadow: "0px 8px 16px rgba(16, 24, 40, 0.07)"
};
