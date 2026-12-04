import { FormTextInput } from "../../../components/FormTextInput";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { LockSimpleIcon, PencilSimpleIcon, PlusCircleIcon, TrashIcon, WarningCircleIcon, XIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, fontScaling, sizing, typography } from "../../../constants/tokens";
import type { GlucoseTagPickerView } from "../hooks/useGlucoseTagPicker";

export function GlucoseTagDialog({ picker }: { picker: GlucoseTagPickerView }) {
  const { t } = useTranslation(["glucose","common"]);
  const { dialog, dialogTag, error, creating } = picker;
  if (!dialog) return null;
  const title = dialog.kind === "create" ? t("glucose:tags.createTitle") : dialog.kind === "edit" ? t("glucose:tags.editTitle") : dialog.kind === "rename" ? t("glucose:tags.renameTitle") : dialog.kind === "blocked" ? t("glucose:tags.blockedTitle") : t("glucose:tags.deleteTitle", { name: dialogTag?.name ?? t("glucose:tags.fallbackName") });
  const Icon = dialog.kind === "create" ? PlusCircleIcon : dialog.kind === "edit" ? PencilSimpleIcon : dialog.kind === "rename" ? WarningCircleIcon : dialog.kind === "blocked" ? LockSimpleIcon : TrashIcon;
  return (
    <>
      <View className="mb-lg flex-row items-center gap-sm">
        <Icon size={sizing["icon-md"]} color={dialog.kind === "rename" ? colors.orange : colors.text} />
        <Text accessibilityRole="header" variant="dialog-title" className="min-w-0 flex-1">{title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.closeDialogLabel")} disabled={creating} onPress={picker.cancelDialog} className="size-touch-compact shrink-0 items-center justify-center"><XIcon size={sizing["icon-md"]} color={colors.textMuted} /></Pressable>
      </View>
      {dialog.kind === "create" ? <>
        <Text variant="small" tone="muted" className="mb-md">{t("glucose:tags.creatingMessage", { name: dialog.name })}</Text>
        <Text variant="small" tone="muted" className="mb-lg">{t("glucose:tags.createHint")}</Text>
        <View className="mb-lg rounded-md border border-border bg-surface-muted p-md"><Text variant="small">{dialog.name}</Text></View>
      </> : null}
      {dialog.kind === "edit" ? <>
        <Text variant="small" tone="muted" className="mb-lg">{t("glucose:tags.currentNameLabel", { name: dialogTag?.name ?? "" })}</Text>
        <Text variant="small" tone="muted" className="mb-sm">{t("glucose:tags.nameLabel")}</Text>
        <FormTextInput accessibilityLabel={t("glucose:tags.nameInputLabel")} autoFocus maxLength={40} allowFontScaling maxFontSizeMultiplier={fontScaling.constrainedMax} onChangeText={picker.changeName} onSubmitEditing={picker.reviewRename} className="mb-lg min-h-input rounded-md border border-border bg-surface px-md py-sm text-text" style={{ fontSize: typography.small.size, lineHeight: typography.small.lineHeight }} value={dialog.name} />
      </> : null}
      {dialog.kind === "rename" ? <>
        <View className="mb-lg rounded-md border border-border bg-surface-muted p-md"><Text variant="small">{t("glucose:tags.renamePreview", { previous: dialogTag?.name ?? "", name: dialog.name })}</Text></View>
        <Text variant="small" tone="muted" className="mb-md">{dialogTag?.usageCount ? t("glucose:tags.renameUsage", { count: dialogTag.usageCount }) : t("glucose:tags.unusedRenameMessage")}</Text>
        <Text variant="small" tone="muted" className="mb-lg">{t("glucose:tags.renamePrompt")}</Text>
      </> : null}
      {dialog.kind === "blocked" ? <>
        <View className="mb-lg rounded-md border border-border bg-surface-muted p-md"><Text variant="small">{t("glucose:tags.blockedUsage", { name: dialogTag?.name ?? "", count: dialogTag?.usageCount ?? 0 })}</Text></View>
        <Text variant="small" tone="muted" className="mb-lg">{t("glucose:tags.blockedMessage")}</Text>
      </> : null}
      {dialog.kind === "delete" ? <Text variant="small" tone="muted" className="mb-lg">{t("glucose:tags.deleteMessage")}</Text> : null}
      {error ? <Text accessibilityRole="alert" variant="small" tone="danger" className="mb-md">{error}</Text> : null}
      {dialog.kind === "blocked" ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.acknowledgeLabel")} onPress={picker.cancelDialog} className="min-h-touch items-center justify-center rounded-md bg-primary px-md py-sm"><Text variant="small" weight="bold" tone="inverse" constrained className="text-center">{t("glucose:tags.acknowledgeButton")}</Text></Pressable> : <View className="flex-row flex-wrap gap-sm">
        <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:tags.cancelLabel")} disabled={creating} onPress={picker.cancelDialog} className="min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md border border-border bg-surface-muted px-md py-sm"><Text variant="small" weight="bold" constrained className="text-center">{dialog.kind === "delete" ? t("glucose:tags.keepButton") : t("common:actions.cancel")}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={dialog.kind === "create" ? t("glucose:tags.createLabel") : dialog.kind === "edit" ? t("glucose:tags.reviewLabel") : dialog.kind === "rename" ? t("glucose:tags.renameLabel") : t("glucose:tags.deleteLabel")} accessibilityState={{ busy: creating }} disabled={creating} onPress={dialog.kind === "create" ? picker.confirmCreate : dialog.kind === "edit" ? picker.reviewRename : dialog.kind === "rename" ? picker.confirmRename : picker.confirmDelete} className={`min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md px-md py-sm ${dialog.kind === "delete" ? "bg-danger" : "bg-primary"}`}>
          <Text variant="small" weight="bold" tone="inverse" constrained className="text-center">{dialog.kind === "create" ? t("common:actions.save") : dialog.kind === "edit" ? t("glucose:tags.saveChangesButton") : dialog.kind === "rename" ? t("common:actions.continue") : t("glucose:tags.deleteButton")}</Text>
        </Pressable>
      </View>}
    </>
  );
}
