import { useTranslation } from "react-i18next";
import { Modal, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { DropIcon, ForkKnifeIcon, PillIcon, XIcon } from "phosphor-react-native";

import { colors, opacity, shadows, sizing } from "../constants/tokens";
import { Text } from "./ui/Text";

interface LogActionMenuProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (kind: "glucose" | "meal" | "medication") => void;
}

/** A compact chooser above the central add button, with native back dismissal. */
export function LogActionMenu({ visible, onClose, onSelect }: LogActionMenuProps) {
  const { t } = useTranslation(["navigation", "today", "meals", "medications", "common"]);
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 justify-end" accessibilityViewIsModal>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common:actions.close")}
          onPress={onClose}
          className="absolute inset-0 bg-text opacity-placeholder-soft"
        />
        <SafeAreaView edges={["left", "right", "bottom"]} pointerEvents="box-none" className="items-center px-md pb-sm">
          <View className="mb-lg max-w-full flex-row flex-wrap items-start justify-center gap-lg rounded-dialog bg-surface px-lg py-lg" style={{ boxShadow: shadows.popover }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("navigation:screens.addGlucoseTitle")}
              onPress={() => onSelect("glucose")}
              className="min-h-touch min-w-touch items-center gap-sm"
            >
              {({ pressed }) => <>
                <View className="size-button items-center justify-center rounded-full bg-glucose-icon-surface" style={{ opacity: pressed ? opacity.mock : 1 }}>
                  <DropIcon size={sizing["icon-md"]} color={colors.glucoseIcon} weight="fill" />
                </View>
                <Text variant="small" weight="bold">{t("today:areas.glucoseLabel")}</Text>
              </>}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("meals:entry.title")}
              onPress={() => onSelect("meal")}
              className="min-h-touch min-w-touch items-center gap-sm"
            >
              {({ pressed }) => <>
                <View className="size-button items-center justify-center rounded-full bg-mock-surface" style={{ opacity: pressed ? opacity.mock : 1 }}>
                  <ForkKnifeIcon size={sizing["icon-md"]} color={colors.accent} />
                </View>
                <Text variant="small" weight="bold">{t("today:areas.mealLabel")}</Text>
              </>}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("medications:screen.title")}
              onPress={() => onSelect("medication")}
              className="min-h-touch min-w-touch items-center gap-sm"
            >
              {({ pressed }) => <>
                <View className="size-button items-center justify-center rounded-full bg-surface-muted" style={{ opacity: pressed ? opacity.mock : 1 }}>
                  <PillIcon size={sizing["icon-md"]} color={colors.purple} />
                </View>
                <Text variant="small" weight="bold">{t("today:areas.medicationLabel")}</Text>
              </>}
            </Pressable>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t("common:actions.close")} onPress={onClose}
            className="size-button items-center justify-center rounded-full bg-primary" style={{ boxShadow: shadows["floating-action"] }}>
            <XIcon size={sizing["icon-xl"]} color={colors.surface} />
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
