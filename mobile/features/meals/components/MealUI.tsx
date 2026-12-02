import { FormTextInput } from "../../../components/FormTextInput";
import type { ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View, type TextInputProps, type TextInputInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "../../../components/ui/Text";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { colors, fontScaling, typography } from "../../../constants/tokens";
import { formatNumber } from "../../../src/i18n/format";
import type { Ingredient } from "../editorTypes";
import type { IngredientSnapshot } from "../types";
import { useFoodName } from "../hooks/useFoodName";

export function MealCard({ children }: { children: ReactNode }) {
  return <View className="gap-sm rounded-md border border-border bg-surface p-lg">{children}</View>;
}
export function MealField({ label, inset = false, error, inputRef, ...props }: TextInputProps & { label: string; inset?: boolean; error?: string; inputRef?: Ref<TextInputInstance> }) {
  return <View className={inset ? "min-w-0 gap-xs rounded-xl border border-border bg-surface p-lg" : "min-w-0 gap-xs"}>
    <View className="flex-row flex-wrap items-center gap-sm">
      <Text variant="caption" tone="muted">{label}</Text>
      {error ? <Text variant="caption" tone="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</Text> : null}
    </View>
    <FormTextInput ref={inputRef} aria-invalid={!!error} accessibilityLabel={label} {...props} allowFontScaling maxFontSizeMultiplier={fontScaling.constrainedMax}
      placeholderTextColor={colors.disabled}
      className={`bg-surface text-text ${inset ? "min-h-touch-compact" : "min-h-input rounded-md border border-border px-md py-sm"} ${props.multiline ? "min-h-notes-min" : ""}`}
      style={{ fontSize: inset ? typography["section-title"].size : typography.body.size, lineHeight: inset ? typography["section-title"].lineHeight : typography.body.lineHeight }} />
  </View>;
}
export function MealAction({ label, onPress, disabled, secondary = false, testID }: { label: string; onPress: () => void; disabled?: boolean; secondary?: boolean; testID?: string }) {
  return <PrimaryButton testID={testID} label={label} onPress={onPress} disabled={disabled} variant={secondary ? "secondary" : "primary"} />;
}
export function MealUseButton({ mealName, onPress }: { mealName: string; onPress: () => void }) {
  const { t } = useTranslation(["meals"]);
  return <Pressable accessibilityRole="button" accessibilityLabel={t("meals:actions.reuseMealLabel", { name: mealName })}
    onPress={onPress} className="min-h-touch-compact min-w-touch-compact shrink-0 items-end justify-center px-xs">
    <Text variant="body" constrained tone="primary">{t("meals:actions.reuse")}</Text>
  </Pressable>;
}
export function MealChip({ label, selected = false, onPress, disabled = false }: { label: string; selected?: boolean; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: selected, disabled }} aria-checked={selected} aria-disabled={disabled}
    disabled={disabled} onPress={onPress}
    className={`min-h-touch-compact max-w-full justify-center rounded-pill border px-lg py-sm ${selected ? "border-primary bg-primary" : "border-border bg-surface"}`}>
    <Text variant="small" constrained weight="semibold" tone={selected ? "inverse" : "default"}>{label}</Text>
  </Pressable>;
}
export function MealDialog({ title, open, close, children, closeLabel }: { title: string; open: boolean; close: () => void; children: ReactNode; closeLabel?: string }) {
  const { t } = useTranslation(["meals"]);
  return <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
    <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} className="flex-1">
      <SafeAreaView className="flex-1 items-center justify-center px-lg py-lg">
        <Pressable accessibilityRole="button" accessibilityLabel={t("meals:actions.close")} onPress={close} className="absolute inset-0 bg-text opacity-placeholder-soft" />
        <View accessibilityViewIsModal className="w-full max-w-dialog overflow-hidden rounded-dialog border border-border bg-surface" style={{ maxHeight: "85%" }}>
          <ScrollView className="w-full shrink grow-0" keyboardShouldPersistTaps="handled" contentContainerClassName="gap-lg p-lg">
            <Text variant="section-title" accessibilityRole="header">{title}</Text>
            {children}
            <MealAction secondary label={closeLabel ?? t("meals:actions.close")} onPress={close} />
          </ScrollView>
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  </Modal>;
}
export function IngredientRows({ ingredients, onEdit, onRemove }: { ingredients: (Ingredient | IngredientSnapshot)[]; onEdit?: (item: Ingredient) => void; onRemove?: (id: string) => void }) {
  const { t } = useTranslation(["meals"]);
  const foodName = useFoodName();
  return <View className="gap-sm">{ingredients.map(item => {
    const saved = "entryId" in item;
    const name = !saved && item.food ? foodName(item.food) : item.name;
    const grams = saved ? item.portion.grams : item.grams;
    const portion = saved ? item.portion.input : item.portion;
    const definition = saved ? item.portion.definitionSnapshot : item.food?.portions.find(row => portion.kind === "defined" && row.id === portion.definitionId) ?? item.original?.portion.definitionSnapshot;
    const quantity = portion.kind === "measured" ? portion : portion.measuredOverride;
    const amount = grams !== null ? t("meals:portion.gramsValue", { value: formatNumber(Number(grams), { maximumFractionDigits: 2 }) })
      : t("meals:portion.amountValue", { value: formatNumber(Number(quantity?.quantity ?? portion.quantity), { maximumFractionDigits: 2 }), unit: quantity?.unit ?? definition?.label ?? "" });
    return <View key={item.id} className="flex-row flex-wrap items-center gap-sm border-b border-border py-sm">
      <View className="min-w-0 flex-1 basis-1/2 gap-xs">
        <Text variant="body" weight="semibold">{name}</Text>
        <Text variant="caption" tone="muted">{amount}</Text>
      </View>
      {onEdit && !saved ? <Pressable accessibilityRole="button" accessibilityLabel={t("meals:ingredients.editLabel", { name })}
        onPress={() => onEdit(item)} className="min-h-touch-compact justify-center px-sm"><Text variant="small" tone="primary">{t("meals:actions.edit")}</Text></Pressable> : null}
      {onRemove ? <Pressable accessibilityRole="button" accessibilityLabel={t("meals:ingredients.removeLabel", { name })}
        onPress={() => onRemove(item.id)} className="min-h-touch-compact justify-center px-sm"><Text variant="small" tone="muted">{t("meals:actions.remove")}</Text></Pressable> : null}
    </View>;
  })}</View>;
}
