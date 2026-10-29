import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { Text } from "../../../components/ui/Text";
import { colors, opacity } from "../../../constants/tokens";

export function CoachScreen() {
  const { t } = useTranslation(["coach"]);
  return (
    <ScreenContainer>
      <View className="mb-xl">
        <Text variant="headline" weight="extrabold" className="mb-sm">{t("coach:screen.title")}</Text>
        <Text variant="body-lg" tone="muted">{t("coach:screen.description")}</Text>
      </View>

      <SectionCard
        style={{ backgroundColor: colors.placeholderSurface, borderColor: colors.placeholderBorder, opacity: opacity.mock }}
        title={t("coach:screen.insightsHeading")}
        titleStyle={{ color: colors.placeholderText }}
      >
        <Text variant="body-lg" style={{ color: colors.placeholderText }}>{t("coach:screen.emptyInsightsMessage")}</Text>
      </SectionCard>
    </ScreenContainer>
  );
}
