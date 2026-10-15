import type { ReactNode } from "react";
import { Text, View } from "react-native";

interface EmptyStateProps {
  title: string;
  action?: ReactNode;
}

export function EmptyState({ title, action }: EmptyStateProps) {
  return (
    <View className="gap-md">
      <Text className="text-[16px] leading-[23px] text-text-muted">{title}</Text>
      {action ? <View className="self-start">{action}</View> : null}
    </View>
  );
}
