import { Pressable, View } from "react-native";

import { Text } from "../../../../components/ui/Text";

interface GlucoseDetailsFooterProps {
  sourceLabel: string;
  createdAtLabel: string;
  updatedAtLabel: string;
  saving: boolean;
  deleting: boolean;
  onDelete: () => void;
}

export function GlucoseDetailsFooter({ sourceLabel, createdAtLabel, updatedAtLabel, saving, deleting, onDelete }: GlucoseDetailsFooterProps) {
  return (
    <View>
      <View className="mb-lg gap-sm">
        <Text variant="small" tone="muted">Source: {sourceLabel}</Text>
        <Text variant="small" tone="muted">Created: {createdAtLabel}</Text>
        <Text variant="small" tone="muted">Updated: {updatedAtLabel}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Delete reading" disabled={saving || deleting} onPress={onDelete}
        className="mt-md min-h-button items-center justify-center rounded-md border border-danger bg-surface px-lg py-md">
        <Text variant="body-lg" weight="extrabold" tone="danger" constrained className="text-center">{deleting ? "Deleting…" : "Delete reading"}</Text>
      </Pressable>
    </View>
  );
}
