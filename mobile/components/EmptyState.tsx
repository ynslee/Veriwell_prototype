import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./ui/Text";

interface EmptyStateProps {
  title: string;
  action?: ReactNode;
}

export function EmptyState({ title, action }: EmptyStateProps) {
  return (
    <View className="gap-md">
      <Text variant="body-lg" tone="muted">{title}</Text>
      {action ? <View className="max-w-full self-start">{action}</View> : null}
    </View>
  );
}
