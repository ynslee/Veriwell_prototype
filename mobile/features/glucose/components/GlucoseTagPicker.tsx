import { FormTextInput } from "../../../components/FormTextInput";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CheckSquareIcon, MagnifyingGlassIcon, SquareIcon, PencilSimpleIcon, PlusIcon, TrashIcon, TagIcon, XIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, fontScaling, sizing, typography } from "../../../constants/tokens";
import { GlucoseTagDialog } from "./GlucoseTagDialog";
import { useGlucoseTagPicker, type GlucoseTagPickerProps } from "../hooks/useGlucoseTagPicker";

export function GlucoseTagPicker(props: GlucoseTagPickerProps & { allowManagement?: boolean }) {
  const { t } = useTranslation(["glucose","common"]);
  const picker = useGlucoseTagPicker(props);
  const allowManagement = props.allowManagement ?? true;
  return (
    <Modal transparent animationType="fade" onRequestClose={picker.dismiss}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} className="flex-1 bg-black/30">
        <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.dismissPickerLabel")} onPress={picker.dismiss} className="absolute inset-0" />
        <SafeAreaView className="flex-1 items-center justify-center px-lg py-lg" style={{ pointerEvents: "box-none" }}>
          {/* Restore the original proportional height cap; native layout updates it when the keyboard or window changes. */}
          <View accessibilityViewIsModal className="w-full max-w-dialog overflow-hidden rounded-dialog border border-border bg-surface" style={{ maxHeight: "85%" }}>
            <ScrollView testID="glucose-tag-dialog-scroll" className="w-full shrink grow-0" contentContainerClassName="p-lg" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" nestedScrollEnabled>
              {picker.dialog ? <GlucoseTagDialog picker={picker} /> : <>
              <View className="mb-sm flex-row items-center gap-sm">
                <TagIcon size={sizing["icon-md"]} color={colors.primary} />
                <Text accessibilityRole="header" variant="dialog-title" className="min-w-0 flex-1">{t("glucose:tags.pickerTitle")}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.closePickerLabel")} onPress={picker.close} className="size-touch-compact shrink-0 items-center justify-center"><XIcon size={sizing["icon-md"]} color={colors.textMuted} /></Pressable>
              </View>
              <Text variant="small" tone="muted" className="mb-lg">{allowManagement ? t("glucose:tags.managementHint") : t("glucose:tags.selectionHint")}</Text>
              <View className="mb-md min-h-touch flex-row items-center gap-sm rounded-md border border-border bg-surface px-md">
                <MagnifyingGlassIcon size={sizing["icon-sm"]} color={colors.textMuted} />
                <FormTextInput accessibilityLabel={t("glucose:tags.searchLabel")} autoCapitalize="none" autoCorrect={false} placeholder={t("glucose:tags.searchPlaceholder")} placeholderTextColor={colors.disabled} allowFontScaling maxFontSizeMultiplier={fontScaling.constrainedMax} onChangeText={picker.changeQuery} className="min-h-touch min-w-0 flex-1 py-sm text-text" style={{ fontSize: typography.small.size, lineHeight: typography.small.lineHeight }} value={picker.query} />
                {picker.query ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.clearSearchLabel")} onPress={picker.clearQuery} className="size-touch-compact shrink-0 items-center justify-center"><XIcon size={sizing["icon-sm"]} color={colors.textMuted} /></Pressable> : null}
              </View>
              <Text accessibilityLiveRegion="polite" variant="caption" tone="muted" className="mb-sm">{picker.resultsLabel}</Text>
              <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled className="max-h-tag-results-max shrink grow-0">
                {picker.results.map(({ id, label, checked, usageLabel }) => (
                  <View key={id} className={`mb-sm min-h-5xl flex-row items-center rounded-md border px-sm ${checked ? "border-primary bg-surface-muted" : "border-border bg-surface"}`}>
                    <Pressable accessibilityRole="checkbox" accessibilityLabel={t("glucose:tags.selectLabel", { name: label })} accessibilityState={{ checked }} onPress={() => picker.toggleTag(id)} className="min-h-5xl min-w-0 flex-1 flex-row items-center gap-sm py-sm">
                      {checked ? <CheckSquareIcon size={sizing["icon-md"]} color={colors.primary} /> : <SquareIcon size={sizing["icon-md"]} color={colors.textMuted} />}
                      <View className="min-w-0 flex-1">
                        <Text variant="small" weight={checked ? "bold" : "regular"} tone={checked ? "primary" : "default"}>{label}</Text>
                        <Text variant="caption" tone="muted" className="mt-xs">{usageLabel}</Text>
                      </View>
                    </Pressable>
                    {allowManagement ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.editLabel", { name: label })} onPress={() => picker.beginEdit(id)} className="size-touch-compact shrink-0 items-center justify-center"><PencilSimpleIcon size={sizing["icon-sm"]} color={colors.textMuted} /></Pressable> : null}
                    {allowManagement ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.deleteActionLabel", { name: label })} onPress={() => picker.beginDelete(id)} className="size-touch-compact shrink-0 items-center justify-center"><TrashIcon size={sizing["icon-sm"]} color={colors.textMuted} /></Pressable> : null}
                  </View>
                ))}
                {picker.results.length === 0 ? <View className="items-center px-md py-xl">
                  <MagnifyingGlassIcon size={sizing["icon-xl"]} color={colors.disabled} />
                  <Text accessibilityLiveRegion="polite" variant="small" weight="bold" className="mt-md">{t("glucose:tags.emptyTitle")}</Text>
                  <Text variant="caption" tone="muted" className="mt-sm text-center">{t("glucose:tags.emptyMessage")}</Text>
                </View> : null}
              </ScrollView>
              {picker.canCreate ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.createButtonLabel")} onPress={picker.beginCreate} className="mt-md min-h-touch flex-row items-center gap-sm rounded-md border border-border bg-surface-muted px-md py-sm"><PlusIcon size={sizing["icon-md"]} color={colors.text} /><Text variant="small" className="min-w-0 flex-1">{t("glucose:tags.createButton", { name: picker.createName })}</Text></Pressable> : null}
              {picker.error ? <Text accessibilityRole="alert" variant="small" tone="danger" className="mt-md">{picker.error}</Text> : null}
              <Text accessibilityLiveRegion="polite" variant="caption" tone="muted" className="my-md">{picker.selectedLabel}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.applyLabel")} onPress={picker.applySelection} className="min-h-touch items-center justify-center rounded-md bg-primary px-md py-sm"><Text variant="small" weight="bold" tone="inverse" constrained className="text-center">{t("common:actions.done")}</Text></Pressable>
              </>}
            </ScrollView>
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
