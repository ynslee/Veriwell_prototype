import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { CheckSquareIcon, MagnifyingGlassIcon, SquareIcon, PencilSimpleIcon, PlusIcon, TrashIcon, TagIcon, XIcon } from "phosphor-react-native";

import { colors } from "../../../constants/theme";
import { GlucoseTagDialog } from "./GlucoseTagDialog";
import { useGlucoseTagPicker, type GlucoseTagPickerProps } from "../hooks/useGlucoseTagPicker";

export function GlucoseTagPicker(props: GlucoseTagPickerProps & { allowManagement?: boolean }) {
  const picker = useGlucoseTagPicker(props);
  const allowManagement = props.allowManagement ?? true;
  return (
    <Modal transparent animationType="fade" onRequestClose={picker.dismiss}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} className="flex-1 items-center justify-center bg-black/30 px-lg">
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss tag picker" onPress={picker.dismiss} className="absolute inset-0" />
        <View accessibilityViewIsModal className="max-h-[85%] w-full max-w-[420px] rounded-[24px] border border-border bg-surface p-lg">
          {picker.dialog ? <GlucoseTagDialog picker={picker} /> : <>
          <View className="mb-sm flex-row items-center gap-sm">
            <TagIcon size={22} color={colors.primary} />
            <Text accessibilityRole="header" className="flex-1 text-[22px] font-bold text-text">Choose tags</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close tag picker" onPress={picker.close} className="h-[44px] w-[44px] items-center justify-center"><XIcon size={22} color={colors.textMuted} /></Pressable>
          </View>
          <Text className="mb-lg text-base text-text-muted">{allowManagement ? "Select tags. Edit or delete them here." : "Select tags. New tags are added when you save."}</Text>
          <View className="mb-md min-h-[48px] flex-row items-center gap-sm rounded-md border border-border bg-surface px-md">
            <MagnifyingGlassIcon size={20} color={colors.textMuted} />
            <TextInput accessibilityLabel="Search glucose tags" autoCapitalize="none" autoCorrect={false} placeholder="Search tags" placeholderTextColor={colors.disabled} onChangeText={picker.changeQuery} className="min-h-[48px] min-w-0 flex-1 text-base text-text" value={picker.query} />
            {picker.query ? <Pressable accessibilityRole="button" accessibilityLabel="Clear tag search" onPress={picker.clearQuery} className="h-[44px] w-[32px] items-center justify-center"><XIcon size={18} color={colors.textMuted} /></Pressable> : null}
          </View>
          <Text accessibilityLiveRegion="polite" className="mb-sm text-sm text-text-muted">{picker.resultsLabel}</Text>
          <ScrollView keyboardShouldPersistTaps="handled" className="max-h-[320px] shrink grow-0">
            {picker.results.map(({ id, label, checked, usageLabel }) => (
              <View key={id} className={`mb-sm min-h-[64px] flex-row items-center rounded-md border px-sm ${checked ? "border-primary bg-surface-muted" : "border-border bg-surface"}`}>
                <Pressable accessibilityRole="checkbox" accessibilityLabel={`Select tag ${label}`} accessibilityState={{ checked }} onPress={() => picker.toggleTag(id)} className="min-h-[64px] min-w-0 flex-1 flex-row items-center gap-sm py-sm">
                  {checked ? <CheckSquareIcon size={24} color={colors.primary} /> : <SquareIcon size={24} color={colors.textMuted} />}
                  <View className="min-w-0 flex-1">
                    <Text className={`text-base ${checked ? "font-bold text-primary" : "text-text"}`}>{label}</Text>
                    <Text className="mt-xs text-xs text-text-muted">{usageLabel}</Text>
                  </View>
                </Pressable>
                {allowManagement ? <Pressable accessibilityRole="button" accessibilityLabel={`Edit tag ${label}`} onPress={() => picker.beginEdit(id)} className="h-[44px] w-[44px] items-center justify-center"><PencilSimpleIcon size={21} color={colors.textMuted} /></Pressable> : null}
                {allowManagement ? <Pressable accessibilityRole="button" accessibilityLabel={`Delete tag ${label}`} onPress={() => picker.beginDelete(id)} className="h-[44px] w-[44px] items-center justify-center"><TrashIcon size={21} color={colors.textMuted} /></Pressable> : null}
              </View>
            ))}
            {picker.results.length === 0 ? <View className="items-center px-md py-xl">
              <MagnifyingGlassIcon size={32} color={colors.disabled} />
              <Text accessibilityLiveRegion="polite" className="mt-md text-base font-bold text-text">No tags found</Text>
              <Text className="mt-sm text-center text-sm text-text-muted">Try a different search or clear the search to see all tags.</Text>
            </View> : null}
          </ScrollView>
          {picker.canCreate ? <Pressable accessibilityRole="button" accessibilityLabel="Create glucose tag" onPress={picker.beginCreate} className="mt-md min-h-[48px] flex-row items-center gap-sm rounded-md border border-border bg-surface-muted px-md py-sm"><PlusIcon size={22} color={colors.text} /><Text className="min-w-0 flex-1 text-base text-text">Create “{picker.createName}”</Text></Pressable> : null}
          {picker.error ? <Text accessibilityRole="alert" className="mt-md text-base text-danger">{picker.error}</Text> : null}
          <Text accessibilityLiveRegion="polite" className="my-md text-sm text-text-muted">{picker.selectedLabel}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Apply glucose tags" onPress={picker.applySelection} className="min-h-[48px] items-center justify-center rounded-md bg-primary"><Text className="text-base font-bold text-surface">Done</Text></Pressable>
          </>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
