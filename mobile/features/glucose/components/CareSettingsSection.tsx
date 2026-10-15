import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";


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
  boxShadow: "0px 8px 18px rgba(16, 24, 40, 0.08)"
};
