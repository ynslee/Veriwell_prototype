import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors } from "../../../constants/theme";

export function CareSettingsSection({
  children,
  title
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <View className="mb-xl">
      <Text className="mb-md px-sm text-[18px] font-black text-text">{title}</Text>
      <View className="overflow-hidden rounded-md border border-border bg-surface" style={[cardShadow, { borderWidth: StyleSheet.hairlineWidth }]}>{children}</View>
    </View>
  );
}

const cardShadow = {
  elevation: 3,
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.08,
  shadowRadius: 18
};
