import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { CheckIcon, XIcon } from "phosphor-react-native";

import { PrimaryButton } from "../../../../components/PrimaryButton";
import { Text } from "../../../../components/ui/Text";
import { colors, sizing } from "../../../../constants/tokens";

interface GlucoseDetailsActionsProps {
  saving: boolean;
  deleting: boolean;
  error: string | null;
  onDiscard: () => void;
  onSave: () => void;
}

export function GlucoseDetailsActions({ saving, deleting, error, onDiscard, onSave }: GlucoseDetailsActionsProps) {
  const { t } = useTranslation(["glucose"]);
  const disabled = saving || deleting;
  return (
    <View className="mb-lg">
      <View className="flex-row flex-wrap gap-md">
        <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:details.discardLabel")} disabled={disabled} onPress={onDiscard}
          className="min-h-button min-w-0 flex-row items-center justify-center gap-sm rounded-md bg-surface-muted px-lg py-md">
          <XIcon size={sizing["icon-sm"]} color={colors.textMuted} />
          <Text variant="small" weight="bold" tone="muted" constrained className="min-w-0 shrink text-center">{t("glucose:details.discardButton")}</Text>
        </Pressable>
        <View className="min-w-0 flex-1 basis-1/2">
          <PrimaryButton accessibilityLabel={t("glucose:details.saveLabel")} label={saving ? t("glucose:entry.savingButton") : t("glucose:details.saveButton")}
            disabled={disabled} className="flex-row gap-sm" leadingIcon={<CheckIcon size={sizing["icon-sm"]} color={colors.surface} />} onPress={onSave} />
        </View>
      </View>
      {error ? <Text accessibilityLiveRegion="polite" variant="body" weight="bold" tone="danger" className="mt-lg">{error}</Text> : null}
    </View>
  );
}
