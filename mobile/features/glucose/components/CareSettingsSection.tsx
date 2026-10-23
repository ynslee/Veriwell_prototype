import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { shadows } from "../../../constants/tokens";

export function CareSettingsSection({
  children,
  title
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <View className="mb-xl">
      <Text variant="section-title" weight="black" className="mb-md px-sm">{title}</Text>
      <View className="overflow-hidden rounded-md border border-border bg-surface" style={[cardShadow, { borderWidth: StyleSheet.hairlineWidth }]}>{children}</View>
    </View>
  );
}

const cardShadow = {
  boxShadow: shadows.section
};
