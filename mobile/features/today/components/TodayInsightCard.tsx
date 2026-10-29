import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { CaretRightIcon, SparkleIcon } from "phosphor-react-native";
import { Text } from "../../../components/ui/Text";
import { colors, shadows, sizing } from "../../../constants/tokens";


interface TodayInsightCardProps {
  onPress: () => void;
}

export function TodayInsightCard({ onPress }: TodayInsightCardProps) {
  const { t } = useTranslation(["today"]);
  return (
    <View
      className="flex-row flex-wrap items-center gap-md rounded-md border border-placeholder-border bg-placeholder-surface p-lg opacity-mock"
      style={cardShadow}
    >
      <View className="min-w-0 flex-1 basis-2/3">
        <Text variant="section-title" weight="black" className="mb-md">{t("today:insight.title")}</Text>
        <Text variant="body-lg" weight="bold" className="mb-md">
          {t("today:insight.description")}</Text>
        <Pressable
          accessibilityLabel={t("today:insight.openLabel")}
          accessibilityRole="button"
          onPress={onPress}
          className="min-h-touch-compact max-w-full flex-row items-center gap-sm self-start rounded-full border border-border px-md py-sm"
        >
          <Text variant="small" weight="extrabold" tone="primary" constrained className="min-w-0 shrink">{t("today:insight.openButton")}</Text>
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
