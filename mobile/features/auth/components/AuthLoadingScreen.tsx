import { useTranslation } from "react-i18next";
import { ActivityIndicator, View } from "react-native";
import { Text } from "../../../components/ui/Text";

export function AuthLoadingScreen() {
  const { t } = useTranslation(["common", "navigation", "auth", "glucose", "settings", "today", "history", "trends", "medications", "coach"]);
  return (
    <View className="flex-1 items-center justify-center bg-background px-screen-x">
      <ActivityIndicator accessibilityLabel={t("auth:session.restoringLabel")} />
      <Text variant="small" tone="muted" className="mt-md max-w-full text-center">{t("auth:session.restoringMessage")}</Text>
    </View>
  );
}
