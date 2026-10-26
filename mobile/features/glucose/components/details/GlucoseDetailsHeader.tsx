import { Pressable, View } from "react-native";
import { DropIcon, XIcon } from "phosphor-react-native";

import { Text } from "../../../../components/ui/Text";
import { colors, sizing } from "../../../../constants/tokens";

export function GlucoseDetailsHeader({ onClose }: { onClose: () => void }) {
  return (
    <View className="mb-xl flex-row items-center gap-md">
      <View className="size-avatar-lg shrink-0 items-center justify-center rounded-full bg-surface-muted">
        <DropIcon size={sizing["icon-lg"]} color={colors.primary} />
      </View>
      <View className="min-w-0 flex-1">
        <Text variant="page-title" weight="black">Blood glucose</Text>
        <Text variant="small" tone="muted">Edit reading</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Close glucose reading" onPress={onClose}
        className="size-touch-compact shrink-0 items-center justify-center rounded-full bg-surface-muted">
        <XIcon size={sizing["icon-md"]} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}
