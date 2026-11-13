import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { DropIcon, XIcon } from "phosphor-react-native";

import { Text } from "../../../../components/ui/Text";
import { colors, sizing } from "../../../../constants/tokens";

export function GlucoseDetailsHeader({ onClose, readOnly = false }: { onClose: () => void; readOnly?: boolean }) {
  const { t } = useTranslation(["glucose"]);
  return (
    <View className="mb-xl flex-row items-center gap-md">
      <View className="size-avatar-lg shrink-0 items-center justify-center rounded-full bg-surface-muted">
        <DropIcon size={sizing["icon-lg"]} color={colors.primary} />
      </View>
      <View className="min-w-0 flex-1">
        <Text variant="page-title" weight="black">{t("glucose:entry.title")}</Text>
        <Text variant="small" tone="muted">{t(readOnly ? "glucose:details.title" : "glucose:details.editTitle")}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:details.closeLabel")} onPress={onClose}
        className="size-touch-compact shrink-0 items-center justify-center rounded-full bg-surface-muted">
        <XIcon size={sizing["icon-md"]} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}
