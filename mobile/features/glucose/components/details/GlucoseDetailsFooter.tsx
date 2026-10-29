import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { Text } from "../../../../components/ui/Text";

interface GlucoseDetailsFooterProps {
  sourceLabel: string;
  createdAtLabel: string;
  updatedAtLabel: string;
  saving: boolean;
  deleting: boolean;
  onDelete: () => void;
}

export function GlucoseDetailsFooter({ sourceLabel, createdAtLabel, updatedAtLabel, saving, deleting, onDelete }: GlucoseDetailsFooterProps) {
  const { t } = useTranslation(["glucose"]);
  return (
    <View>
      <View className="mb-lg gap-sm">
        <Text variant="small" tone="muted">{t("glucose:details.sourceLabel", { source: sourceLabel })}</Text>
        <Text variant="small" tone="muted">{t("glucose:details.createdLabel", { date: createdAtLabel })}</Text>
        <Text variant="small" tone="muted">{t("glucose:details.updatedLabel", { date: updatedAtLabel })}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:details.deleteButton")} disabled={saving || deleting} onPress={onDelete}
        className="mt-md min-h-button items-center justify-center rounded-md border border-danger bg-surface px-lg py-md">
        <Text variant="body-lg" weight="extrabold" tone="danger" constrained className="text-center">{deleting ? t("glucose:details.deletingButton") : t("glucose:details.deleteButton")}</Text>
      </Pressable>
    </View>
  );
}
