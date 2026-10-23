import { View } from "react-native";

import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { Text } from "../../../components/ui/Text";
import { colors, opacity } from "../../../constants/tokens";

export function CoachScreen() {
  return (
    <ScreenContainer>
      <View className="mb-xl">
        <Text variant="headline" weight="extrabold" className="mb-sm">Coach</Text>
        <Text variant="body-lg" tone="muted">Personalized coaching will be added later.</Text>
      </View>

      <SectionCard
        style={{ backgroundColor: colors.placeholderSurface, borderColor: colors.placeholderBorder, opacity: opacity.mock }}
        title="Insights"
        titleStyle={{ color: colors.placeholderText }}
      >
        <Text variant="body-lg" style={{ color: colors.placeholderText }}>Insights are not available in this prototype.</Text>
      </SectionCard>
    </ScreenContainer>
  );
}
