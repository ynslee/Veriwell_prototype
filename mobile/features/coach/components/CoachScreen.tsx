import { Text, View } from "react-native";

import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { colors } from "../../../constants/theme";

export function CoachScreen() {
  return (
    <ScreenContainer>
      <View className="mb-xl">
        <Text className="mb-sm text-[30px] font-extrabold text-text">Coach</Text>
        <Text className="text-[16px] leading-[23px] text-text-muted">Personalized coaching will be added later.</Text>
      </View>

      <SectionCard
        style={{ backgroundColor: colors.placeholderSurface, borderColor: colors.placeholderBorder, opacity: 0.72 }}
        title="Insights"
        titleStyle={{ color: colors.placeholderText }}
      >
        <Text className="text-[16px] leading-[23px] text-placeholder-text">Insights are not available in this prototype.</Text>
      </SectionCard>
    </ScreenContainer>
  );
}
