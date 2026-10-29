import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, shadows, sizing } from "../../../constants/tokens";
import AppIcon from "../../../components/icons/AppIcon";

interface TodayNextUpCardProps {
  onPress: () => void;
}

export function TodayNextUpCard({ onPress }: TodayNextUpCardProps) {
  const { t } = useTranslation(["today"]);
  return (
    <Pressable
      accessibilityLabel={t("today:nextReminder.openLabel")}
      accessibilityRole="button"
      onPress={onPress}
      className="mb-md flex-row flex-wrap items-center gap-md rounded-md border border-mock-border bg-mock-surface p-md opacity-mock"
      style={({ pressed }) => [cardShadow, pressed && { backgroundColor: colors.surfaceMuted }]}
    >
      <View className="size-icon-lg shrink-0 items-center justify-center">
        <AppIcon name="reminder" size={sizing["icon-lg"]} color={colors.textMuted} />
      </View>
      <View className="min-w-0 flex-1 basis-1/3">
        <Text variant="body-lg" weight="extrabold" className="mb-xs">{t("today:nextReminder.title")}</Text>
        <Text variant="small" weight="semibold" tone="muted">{t("today:nextReminder.description")}</Text>
      </View>
      <View className="max-w-full flex-row items-center gap-xs">
        <Text variant="small" weight="bold" tone="muted" constrained className="min-w-0 shrink">{t("today:nextReminder.relativeTime")}</Text>
        <CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} />
      </View>
    </Pressable>
  );
}

const cardShadow = {
  boxShadow: shadows.card
};
