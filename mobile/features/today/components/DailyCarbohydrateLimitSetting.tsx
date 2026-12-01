import { FormTextInput } from "../../../components/FormTextInput";
import { View, Pressable, ActivityIndicator } from "react-native";
import { useTranslation } from "react-i18next";
import { Text } from "../../../components/ui/Text";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { fontScaling, typography } from "../../../constants/tokens";
import { useDailyCarbohydrateLimit } from "../hooks/useDailyCarbohydrateLimit";

export function DailyCarbohydrateLimitSetting() {
  const { t } = useTranslation(["today", "common"]);
  const form = useDailyCarbohydrateLimit();
  if (!form.enabled) return null;
  return <View className="mb-xl gap-md rounded-md border border-border bg-surface p-lg">
    <Text variant="section-title" weight="black">{t("today:preferences.title")}</Text>
    <Text variant="small" tone="muted">{t("today:preferences.description")}</Text>
    {form.loading ? <ActivityIndicator accessibilityLabel={t("today:preferences.loading")} /> : null}
    {form.loadError ? <View className="gap-sm">
      <Text accessibilityRole="alert" variant="small" tone="danger">{t("today:preferences.loadError")}</Text>
      <Pressable accessibilityRole="button" onPress={form.retry} className="min-h-touch-compact justify-center"><Text variant="small" tone="primary">{t("common:actions.retry")}</Text></Pressable>
    </View> : <>
      <Text variant="small" weight="bold">{t("today:preferences.limitLabel")}</Text>
      <FormTextInput accessibilityLabel={t("today:preferences.limitLabel")} value={form.input} onChangeText={form.change}
        editable={!form.loading && !form.saving} keyboardType="decimal-pad" maxLength={9}
        placeholder={t("today:preferences.unsetPlaceholder")} className="min-h-touch rounded-md border border-border px-md py-sm text-text"
        style={{ fontSize: typography.body.size, lineHeight: typography.body.lineHeight }} maxFontSizeMultiplier={fontScaling.constrainedMax} />
      <Text variant="caption" tone="muted">{t("today:preferences.clearHint")}</Text>
      {form.invalid || form.saveError ? <Text accessibilityRole="alert" variant="small" tone="danger">{t(form.invalid ? "today:preferences.invalidLimit" : "today:preferences.saveError")}</Text> : null}
      {form.saved ? <Text accessibilityLiveRegion="polite" variant="small">{t("today:preferences.saved")}</Text> : null}
      <PrimaryButton label={t(form.saving ? "today:preferences.saving" : "today:preferences.save")} disabled={!form.canSave} onPress={() => { void form.save(); }} />
    </>}
  </View>;
}
