import { Pressable, TextInput, View } from "react-native";
import { LockSimpleIcon, PencilSimpleIcon, PlusCircleIcon, TrashIcon, WarningCircleIcon, XIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, fontScaling, sizing, typography } from "../../../constants/tokens";
import type { GlucoseTagPickerView } from "../hooks/useGlucoseTagPicker";

export function GlucoseTagDialog({ picker }: { picker: GlucoseTagPickerView }) {
  const { dialog, dialogTag, error } = picker;
  if (!dialog) return null;
  const title = dialog.kind === "create" ? "Create this tag?" : dialog.kind === "edit" ? "Edit tag" : dialog.kind === "rename" ? "Confirm tag change" : dialog.kind === "blocked" ? "This tag is in use" : `Delete “${dialogTag?.name ?? "tag"}”?`;
  const Icon = dialog.kind === "create" ? PlusCircleIcon : dialog.kind === "edit" ? PencilSimpleIcon : dialog.kind === "rename" ? WarningCircleIcon : dialog.kind === "blocked" ? LockSimpleIcon : TrashIcon;
  return (
    <>
      <View className="mb-lg flex-row items-center gap-sm">
        <Icon size={sizing["icon-md"]} color={dialog.kind === "rename" ? colors.orange : colors.text} />
        <Text accessibilityRole="header" variant="dialog-title" className="min-w-0 flex-1">{title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close tag confirmation" onPress={picker.cancelDialog} className="size-touch-compact shrink-0 items-center justify-center"><XIcon size={sizing["icon-md"]} color={colors.textMuted} /></Pressable>
      </View>
      {dialog.kind === "create" ? <>
        <Text variant="small" tone="muted" className="mb-md">You are creating “{dialog.name}”.</Text>
        <Text variant="small" tone="muted" className="mb-lg">Please check the name before saving it.</Text>
        <View className="mb-lg rounded-md border border-border bg-surface-muted p-md"><Text variant="small">{dialog.name}</Text></View>
      </> : null}
      {dialog.kind === "edit" ? <>
        <Text variant="small" tone="muted" className="mb-lg">Current name: {dialogTag?.name}</Text>
        <Text variant="small" tone="muted" className="mb-sm">Tag name</Text>
        <TextInput accessibilityLabel="Edit tag name" autoFocus maxLength={40} allowFontScaling maxFontSizeMultiplier={fontScaling.constrainedMax} onChangeText={picker.changeName} onSubmitEditing={picker.reviewRename} className="mb-lg min-h-input rounded-md border border-border bg-surface px-md py-sm text-text" style={{ fontSize: typography.small.size, lineHeight: typography.small.lineHeight }} value={dialog.name} />
      </> : null}
      {dialog.kind === "rename" ? <>
        <View className="mb-lg rounded-md border border-border bg-surface-muted p-md"><Text variant="small">“{dialogTag?.name}” → “{dialog.name}”</Text></View>
        <Text variant="small" tone="muted" className="mb-md">{dialogTag?.usageCount ? `This updates the label on all ${dialogTag.usageCount} saved ${dialogTag.usageCount === 1 ? "reading" : "readings"} using this tag.` : "This changes the name in your tag library and current selection."}</Text>
        <Text variant="small" tone="muted" className="mb-lg">Do you want to continue?</Text>
      </> : null}
      {dialog.kind === "blocked" ? <>
        <View className="mb-lg rounded-md border border-border bg-surface-muted p-md"><Text variant="small">{dialogTag?.name} · {dialogTag?.usageCount} saved {dialogTag?.usageCount === 1 ? "reading" : "readings"}</Text></View>
        <Text variant="small" tone="muted" className="mb-lg">Remove it from those readings before deleting it. You can still uncheck it for this reading.</Text>
      </> : null}
      {dialog.kind === "delete" ? <Text variant="small" tone="muted" className="mb-lg">This tag is not used on any saved readings. It will be removed from your tag library and current selection.</Text> : null}
      {error ? <Text accessibilityRole="alert" variant="small" tone="danger" className="mb-md">{error}</Text> : null}
      {dialog.kind === "blocked" ? <Pressable accessibilityRole="button" accessibilityLabel="Acknowledge tag in use" onPress={picker.cancelDialog} className="min-h-touch items-center justify-center rounded-md bg-primary px-md py-sm"><Text variant="small" weight="bold" tone="inverse" constrained className="text-center">Got it</Text></Pressable> : <View className="flex-row flex-wrap gap-sm">
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel tag action" onPress={picker.cancelDialog} className="min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md border border-border bg-surface-muted px-md py-sm"><Text variant="small" weight="bold" constrained className="text-center">{dialog.kind === "delete" ? "Keep tag" : "Cancel"}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={dialog.kind === "create" ? "Save new tag" : dialog.kind === "edit" ? "Review tag changes" : dialog.kind === "rename" ? "Continue tag rename" : "Confirm tag deletion"} onPress={dialog.kind === "create" ? picker.confirmCreate : dialog.kind === "edit" ? picker.reviewRename : dialog.kind === "rename" ? picker.confirmRename : picker.confirmDelete} className={`min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md px-md py-sm ${dialog.kind === "delete" ? "bg-danger" : "bg-primary"}`}>
          <Text variant="small" weight="bold" tone="inverse" constrained className="text-center">{dialog.kind === "create" ? "Save" : dialog.kind === "edit" ? "Save changes" : dialog.kind === "rename" ? "Continue" : "Delete tag"}</Text>
        </Pressable>
      </View>}
    </>
  );
}
