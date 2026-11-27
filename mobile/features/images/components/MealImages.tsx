import { ActivityIndicator, Image, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "../../../components/ui/Text";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { colors } from "../../../constants/tokens";
import { useAppImageContent, useMealImageContent } from "../hooks/useMealImageContent";
import type { ImageContentApi } from "../types";

export function MealImages({ imageIds }: { imageIds: string[] }) {
  const connection = useAppImageContent();
  if (!connection) return null;
  return <View className="gap-md">
    {imageIds.map(id => <MealImage key={`${connection.accountId}:${id}`} id={id} api={connection.api} />)}
  </View>;
}

export function MealImage({ id, api }: { id: string; api: ImageContentApi }) {
  const { t } = useTranslation(["meals", "common"]);
  const content = useMealImageContent(id, api);
  if (content.error) return <View className="gap-sm">
    <Text variant="small" tone="danger" accessibilityRole="alert">{t("meals:photo.saved.error")}</Text>
    <PrimaryButton label={t("meals:actions.retry")} onPress={content.retry} />
  </View>;
  if (!content.uri) return <ActivityIndicator color={colors.primary} accessibilityLabel={t("meals:photo.saved.loading")} />;
  return <Image source={{ uri: content.uri }} accessibilityLabel={t("meals:photo.previewLabel")} resizeMode="contain"
    onError={content.reportDecodeError} className="aspect-square w-full rounded-md bg-surface-muted" />;
}
