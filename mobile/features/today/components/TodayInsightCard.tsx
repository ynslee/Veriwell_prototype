import { Pressable, View } from "react-native";
import { CaretRightIcon, SparkleIcon } from "phosphor-react-native";
import { Text } from "../../../components/ui/Text";
import { colors, shadows, sizing } from "../../../constants/tokens";


interface TodayInsightCardProps {
  onPress: () => void;
}

export function TodayInsightCard({ onPress }: TodayInsightCardProps) {
  return (
    <View
      className="flex-row flex-wrap items-center gap-md rounded-md border border-placeholder-border bg-placeholder-surface p-lg opacity-mock"
      style={cardShadow}
    >
      <View className="min-w-0 flex-1 basis-2/3">
        <Text variant="section-title" weight="black" className="mb-md">AI Insight</Text>
        <Text variant="body-lg" weight="bold" className="mb-md">
          Your glucose tends to rise after high-carb lunches. A 10-15 min walk
          after eating may help.
        </Text>
        <Pressable
          accessibilityLabel="Open coach"
          accessibilityRole="button"
          onPress={onPress}
          className="min-h-touch-compact max-w-full flex-row items-center gap-sm self-start rounded-full border border-border px-md py-sm"
        >
          <Text variant="small" weight="extrabold" tone="primary" constrained className="min-w-0 shrink">View in Coach</Text>
          <CaretRightIcon size={sizing["icon-sm"]} color={colors.primary} />
        </Pressable>
      </View>
      <View className="size-avatar-xl shrink-0 items-center justify-center rounded-full bg-surface">
        <SparkleIcon size={sizing["icon-hero"]} color={colors.purple} />
      </View>
    </View>
  );
}

const cardShadow = {
  boxShadow: shadows.card
};
