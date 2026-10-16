import { Pressable, Text, TextInput, View } from "react-native";
import { LockSimpleIcon, PencilSimpleIcon, PlusCircleIcon, TrashIcon, WarningCircleIcon, XIcon } from "phosphor-react-native";

import { colors } from "../../../constants/theme";
import type { GlucoseTagPickerView } from "../hooks/useGlucoseTagPicker";

export function GlucoseTagDialog({ picker }: { picker: GlucoseTagPickerView }) {
  const { dialog, dialogTag, error } = picker;
  if (!dialog) return null;
  const title = dialog.kind === "create" ? "Create this tag?" : dialog.kind === "edit" ? "Edit tag" : dialog.kind === "rename" ? "Confirm tag change" : dialog.kind === "blocked" ? "This tag is in use" : `Delete “${dialogTag?.name ?? "tag"}”?`;
  const Icon = dialog.kind === "create" ? PlusCircleIcon : dialog.kind === "edit" ? PencilSimpleIcon : dialog.kind === "rename" ? WarningCircleIcon : dialog.kind === "blocked" ? LockSimpleIcon : TrashIcon;
  return (
    <>
      <View className="mb-lg flex-row items-center gap-sm">
        <Icon size={24} color={dialog.kind === "rename" ? colors.orange : colors.text} />
        <Text accessibilityRole="header" className="flex-1 text-[22px] font-bold text-text">{title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close tag confirmation" onPress={picker.cancelDialog} className="h-[44px] w-[44px] items-center justify-center"><XIcon size={22} color={colors.textMuted} /></Pressable>
      </View>
      {dialog.kind === "create" ? <>
        <Text className="mb-md text-base leading-[24px] text-text-muted">You are creating “{dialog.name}”.</Text>
        <Text className="mb-lg text-base leading-[24px] text-text-muted">Please check the name before saving it.</Text>
        <View className="mb-lg rounded-md border border-border bg-surface-muted p-md"><Text className="text-base text-text">{dialog.name}</Text></View>
      </> : null}
      {dialog.kind === "edit" ? <>
        <Text className="mb-lg text-base text-text-muted">Current name: {dialogTag?.name}</Text>
        <Text className="mb-sm text-base text-text-muted">Tag name</Text>
        <TextInput accessibilityLabel="Edit tag name" autoFocus maxLength={40} onChangeText={picker.changeName} onSubmitEditing={picker.reviewRename} className="mb-lg min-h-[52px] rounded-md border border-border bg-surface px-md text-base text-text" value={dialog.name} />
      </> : null}
      {dialog.kind === "rename" ? <>
        <View className="mb-lg rounded-md border border-border bg-surface-muted p-md"><Text className="text-base text-text">“{dialogTag?.name}” → “{dialog.name}”</Text></View>
        <Text className="mb-md text-base leading-[24px] text-text-muted">{dialogTag?.usageCount ? `This updates the label on all ${dialogTag.usageCount} saved ${dialogTag.usageCount === 1 ? "reading" : "readings"} using this tag.` : "This changes the name in your tag library and current selection."}</Text>
        <Text className="mb-lg text-base text-text-muted">Do you want to continue?</Text>
      </> : null}
      {dialog.kind === "blocked" ? <>
        <View className="mb-lg rounded-md border border-border bg-surface-muted p-md"><Text className="text-base text-text">{dialogTag?.name} · {dialogTag?.usageCount} saved {dialogTag?.usageCount === 1 ? "reading" : "readings"}</Text></View>
        <Text className="mb-lg text-base leading-[24px] text-text-muted">Remove it from those readings before deleting it. You can still uncheck it for this reading.</Text>
      </> : null}
      {dialog.kind === "delete" ? <Text className="mb-lg text-base leading-[24px] text-text-muted">This tag is not used on any saved readings. It will be removed from your tag library and current selection.</Text> : null}
      {error ? <Text accessibilityRole="alert" className="mb-md text-base text-danger">{error}</Text> : null}
      {dialog.kind === "blocked" ? <Pressable accessibilityRole="button" accessibilityLabel="Acknowledge tag in use" onPress={picker.cancelDialog} className="min-h-[48px] items-center justify-center rounded-md bg-primary"><Text className="text-base font-bold text-surface">Got it</Text></Pressable> : <View className="flex-row gap-sm">
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel tag action" onPress={picker.cancelDialog} className="min-h-[48px] flex-1 items-center justify-center rounded-md border border-border bg-surface-muted px-md"><Text className="text-base font-bold text-text">{dialog.kind === "delete" ? "Keep tag" : "Cancel"}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={dialog.kind === "create" ? "Save new tag" : dialog.kind === "edit" ? "Review tag changes" : dialog.kind === "rename" ? "Continue tag rename" : "Confirm tag deletion"} onPress={dialog.kind === "create" ? picker.confirmCreate : dialog.kind === "edit" ? picker.reviewRename : dialog.kind === "rename" ? picker.confirmRename : picker.confirmDelete} className={`min-h-[48px] flex-1 items-center justify-center rounded-md px-md ${dialog.kind === "delete" ? "bg-danger" : "bg-primary"}`}>
          <Text className="text-base font-bold text-surface">{dialog.kind === "create" ? "Save" : dialog.kind === "edit" ? "Save changes" : dialog.kind === "rename" ? "Continue" : "Delete tag"}</Text>
        </Pressable>
      </View>}
    </>
  );
}
