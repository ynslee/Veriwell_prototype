import { useTranslation } from "react-i18next";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { InfoIcon } from "phosphor-react-native";
import { colors, sizing } from "../../../constants/tokens";
import { Text } from "../../../components/ui/Text";
import { useTrendsInfo } from "../hooks/useTrendsInfo";

/** Compact dialog follows existing picker patterns, with an outside-tap backdrop. */
export function TrendsInfo({ label, accessibilityLabel, explanation, heading = false, iconOnly = false }: {
  label: string; accessibilityLabel: string; explanation: string; heading?: boolean; iconOnly?: boolean;
}) {
  const { t } = useTranslation(["trends","common"]);
  const info = useTrendsInfo();
  return <View className="min-w-0">
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ expanded: info.open }} aria-expanded={info.open} accessibilityElementsHidden={info.open} importantForAccessibility={info.open ? "no-hide-descendants" : "auto"} onPress={info.toggle} className={iconOnly ? "size-touch-compact items-center justify-center" : "min-h-touch-compact flex-row items-center gap-sm self-start"}>
      {!iconOnly ? <Text accessibilityRole={heading ? "header" : undefined} variant={heading ? "section-title" : "small"} weight={heading ? "bold" : "semibold"} tone={heading ? "default" : "muted"} className="shrink">{label}</Text> : null}
      <InfoIcon size={sizing["icon-sm"]} color={heading ? colors.textMuted : colors.primary} />
    </Pressable>
    {info.open ? <Modal transparent animationType="fade" onRequestClose={info.close}>
      <SafeAreaView className="flex-1 bg-black/20">
        <ScrollView className="flex-1" contentContainerClassName="grow items-center justify-center p-lg" keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" accessibilityLabel={t("trends:info.dismissLabel", { label: accessibilityLabel })} onPress={info.close} className="absolute inset-0" />
          <View accessibilityViewIsModal className="w-full max-w-dialog-sm rounded-lg border border-border bg-surface p-lg">
            <Pressable accessibilityRole="button" accessibilityLabel={t("trends:info.closeLabel", { label: accessibilityLabel })} onPress={info.close} className="mb-sm min-h-touch-compact flex-row items-center gap-sm self-start">
              <Text variant="body-lg" weight="semibold" className="shrink">{label}</Text>
              <InfoIcon size={sizing["icon-sm"]} color={colors.primary} />
            </Pressable>
            <Text variant="small" tone="muted">{explanation}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t("trends:info.doneLabel", { label: accessibilityLabel })} onPress={info.close} className="mt-sm min-h-touch-compact justify-center self-end">
              <Text variant="small" weight="semibold" tone="primary">{t("common:actions.close")}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal> : null}
  </View>;
}
