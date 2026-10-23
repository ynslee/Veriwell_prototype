import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CheckSquareIcon, MagnifyingGlassIcon, SquareIcon, PencilSimpleIcon, PlusIcon, TrashIcon, TagIcon, XIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, fontScaling, sizing, typography } from "../../../constants/tokens";
import { GlucoseTagDialog } from "./GlucoseTagDialog";
import { useGlucoseTagPicker, type GlucoseTagPickerProps } from "../hooks/useGlucoseTagPicker";

export function GlucoseTagPicker(props: GlucoseTagPickerProps & { allowManagement?: boolean }) {
  const picker = useGlucoseTagPicker(props);
  const allowManagement = props.allowManagement ?? true;
  return (
    <Modal transparent animationType="fade" onRequestClose={picker.dismiss}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} className="flex-1 bg-black/30">
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss tag picker" onPress={picker.dismiss} className="absolute inset-0" />
        <SafeAreaView className="flex-1 items-center justify-center px-lg py-lg" pointerEvents="box-none">
          {/* Restore the original proportional height cap; native layout updates it when the keyboard or window changes. */}
          <View accessibilityViewIsModal className="w-full max-w-dialog overflow-hidden rounded-dialog border border-border bg-surface" style={{ maxHeight: "85%" }}>
            <ScrollView testID="glucose-tag-dialog-scroll" className="w-full shrink grow-0" contentContainerClassName="p-lg" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" nestedScrollEnabled>
              {picker.dialog ? <GlucoseTagDialog picker={picker} /> : <>
              <View className="mb-sm flex-row items-center gap-sm">
                <TagIcon size={sizing["icon-md"]} color={colors.primary} />
                <Text accessibilityRole="header" variant="dialog-title" className="min-w-0 flex-1">Choose tags</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Close tag picker" onPress={picker.close} className="size-touch-compact shrink-0 items-center justify-center"><XIcon size={sizing["icon-md"]} color={colors.textMuted} /></Pressable>
              </View>
              <Text variant="small" tone="muted" className="mb-lg">{allowManagement ? "Select tags. Edit or delete them here." : "Select tags. New tags are added when you save."}</Text>
              <View className="mb-md min-h-touch flex-row items-center gap-sm rounded-md border border-border bg-surface px-md">
                <MagnifyingGlassIcon size={sizing["icon-sm"]} color={colors.textMuted} />
                <TextInput accessibilityLabel="Search glucose tags" autoCapitalize="none" autoCorrect={false} placeholder="Search tags" placeholderTextColor={colors.disabled} allowFontScaling maxFontSizeMultiplier={fontScaling.constrainedMax} onChangeText={picker.changeQuery} className="min-h-touch min-w-0 flex-1 py-sm text-text" style={{ fontSize: typography.small.size, lineHeight: typography.small.lineHeight }} value={picker.query} />
                {picker.query ? <Pressable accessibilityRole="button" accessibilityLabel="Clear tag search" onPress={picker.clearQuery} className="size-touch-compact shrink-0 items-center justify-center"><XIcon size={sizing["icon-sm"]} color={colors.textMuted} /></Pressable> : null}
              </View>
              <Text accessibilityLiveRegion="polite" variant="caption" tone="muted" className="mb-sm">{picker.resultsLabel}</Text>
              {/* Preserve the existing results viewport until the proposed tag-results-max token is approved; the outer dialog can scroll at short heights. */}
              {/* eslint-disable-next-line design-system/no-arbitrary-values -- Keep the legacy 320dp result-list cap pending token approval. */}
              <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled className="max-h-[320px] shrink grow-0">
                {picker.results.map(({ id, label, checked, usageLabel }) => (
                  <View key={id} className={`mb-sm min-h-5xl flex-row items-center rounded-md border px-sm ${checked ? "border-primary bg-surface-muted" : "border-border bg-surface"}`}>
                    <Pressable accessibilityRole="checkbox" accessibilityLabel={`Select tag ${label}`} accessibilityState={{ checked }} onPress={() => picker.toggleTag(id)} className="min-h-5xl min-w-0 flex-1 flex-row items-center gap-sm py-sm">
                      {checked ? <CheckSquareIcon size={sizing["icon-md"]} color={colors.primary} /> : <SquareIcon size={sizing["icon-md"]} color={colors.textMuted} />}
                      <View className="min-w-0 flex-1">
                        <Text variant="small" weight={checked ? "bold" : "regular"} tone={checked ? "primary" : "default"}>{label}</Text>
                        <Text variant="caption" tone="muted" className="mt-xs">{usageLabel}</Text>
                      </View>
                    </Pressable>
                    {allowManagement ? <Pressable accessibilityRole="button" accessibilityLabel={`Edit tag ${label}`} onPress={() => picker.beginEdit(id)} className="size-touch-compact shrink-0 items-center justify-center"><PencilSimpleIcon size={sizing["icon-sm"]} color={colors.textMuted} /></Pressable> : null}
                    {allowManagement ? <Pressable accessibilityRole="button" accessibilityLabel={`Delete tag ${label}`} onPress={() => picker.beginDelete(id)} className="size-touch-compact shrink-0 items-center justify-center"><TrashIcon size={sizing["icon-sm"]} color={colors.textMuted} /></Pressable> : null}
                  </View>
                ))}
                {picker.results.length === 0 ? <View className="items-center px-md py-xl">
                  <MagnifyingGlassIcon size={sizing["icon-xl"]} color={colors.disabled} />
                  <Text accessibilityLiveRegion="polite" variant="small" weight="bold" className="mt-md">No tags found</Text>
                  <Text variant="caption" tone="muted" className="mt-sm text-center">Try a different search or clear the search to see all tags.</Text>
                </View> : null}
              </ScrollView>
              {picker.canCreate ? <Pressable accessibilityRole="button" accessibilityLabel="Create glucose tag" onPress={picker.beginCreate} className="mt-md min-h-touch flex-row items-center gap-sm rounded-md border border-border bg-surface-muted px-md py-sm"><PlusIcon size={sizing["icon-md"]} color={colors.text} /><Text variant="small" className="min-w-0 flex-1">Create “{picker.createName}”</Text></Pressable> : null}
              {picker.error ? <Text accessibilityRole="alert" variant="small" tone="danger" className="mt-md">{picker.error}</Text> : null}
              <Text accessibilityLiveRegion="polite" variant="caption" tone="muted" className="my-md">{picker.selectedLabel}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Apply glucose tags" onPress={picker.applySelection} className="min-h-touch items-center justify-center rounded-md bg-primary px-md py-sm"><Text variant="small" weight="bold" tone="inverse" constrained className="text-center">Done</Text></Pressable>
              </>}
            </ScrollView>
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
