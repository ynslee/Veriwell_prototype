import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { XIcon } from "phosphor-react-native";
import { Text } from "./ui/Text";
import { colors, sizing } from "../constants/tokens";

export function PickerDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useTranslation(["common", "navigation"]);
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-black/30">
        <ScrollView className="flex-1 w-full" contentContainerClassName="grow items-center justify-center px-lg py-lg" keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" accessibilityLabel={t("common:picker.dismissLabel")} onPress={onClose} className="absolute inset-0" />
          <View accessibilityViewIsModal className="w-full max-w-dialog-sm rounded-dialog border border-border bg-surface p-lg">
            <View className="mb-lg flex-row items-center gap-sm">
              <Text accessibilityRole="header" variant="title" className="min-w-0 flex-1">{title}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t("common:picker.closeLabel")} onPress={onClose} className="size-touch-compact shrink-0 items-center justify-center"><XIcon size={sizing["icon-md"]} color={colors.textMuted} /></Pressable>
            </View>
            {children}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

