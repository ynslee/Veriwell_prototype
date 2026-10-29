import { Pressable, View } from "react-native";
import { CaretRightIcon, CheckIcon, TranslateIcon } from "phosphor-react-native";
import { useTranslation } from "react-i18next";
import { useLanguagePicker } from "../hooks/useLanguagePicker";
import { colors, sizing } from "../constants/tokens";
import { PickerDialog } from "./PickerDialog";
import { Text } from "./ui/Text";

const errorKeys = { load: "settings:language.loadError", save: "settings:language.saveError", refresh: "settings:language.refreshError", download: "settings:language.downloadError" } as const;

export function LanguageSetting() {
  const { t } = useTranslation(["settings"]);
  const picker = useLanguagePicker();
  if (!picker.visible) return null;
  const systemLabel = t("settings:language.systemDetected", { language: picker.detectedNativeName });
  const selectedLabel = picker.preference === "system" ? systemLabel : picker.selectedNativeName;
  const options = [{ code: "system" as const, nativeName: t("settings:language.systemLabel") }, ...picker.languages];
  return <View className="mb-xl">
    <Text variant="section-title" weight="black" className="mb-md px-sm">{t("settings:language.title")}</Text>
    <Pressable accessibilityRole="button" accessibilityState={{ busy: picker.pending }} accessibilityLabel={t("settings:screen.detailLabel", { label: t("settings:language.title"), status: selectedLabel })}
      onPress={picker.show} className="min-h-setting-row-min flex-row items-center gap-md rounded-md border border-border bg-surface px-lg py-md">
      <TranslateIcon size={sizing["icon-md"]} color={colors.primary} />
      <View className="min-w-0 flex-1 gap-xs">
        <Text variant="small" weight="black">{t("settings:language.title")}</Text>
        <Text accessibilityLiveRegion="polite" variant="small" tone="muted">{picker.pending ? t("settings:language.downloadingLabel", { language: picker.pendingNativeName }) : selectedLabel}</Text>
      </View>
      <CaretRightIcon size={sizing["icon-md"]} color={colors.textMuted} />
    </Pressable>
    {picker.open ? <PickerDialog title={t("settings:language.title")} onClose={picker.close}>
      <View accessibilityRole="radiogroup">
        {options.map(({ code, nativeName }) => {
          const selected = picker.preference === code;
          return <Pressable key={code} accessibilityRole="radio" accessibilityLabel={code === "system" ? systemLabel : nativeName}
            accessibilityState={{ selected, checked: selected, busy: picker.pendingLanguage === code }}
            onPress={() => { void picker.select(code); }} className="min-h-touch flex-row items-center gap-md rounded-md px-md py-sm">
            <View className="min-w-0 flex-1 gap-xs">
              <Text variant="body" weight={selected ? "bold" : "regular"}>{nativeName}</Text>
              {code === "system" ? <Text variant="small" tone="muted">{systemLabel}</Text> : null}
            </View>
            {selected ? <CheckIcon size={sizing["icon-md"]} color={colors.primary} /> : null}
          </Pressable>;
        })}
      </View>
      {picker.pending ? <Text accessibilityLiveRegion="polite" variant="small">{t("settings:language.savingLabel")}</Text> : null}
      {picker.error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" variant="small" tone="danger">{t(errorKeys[picker.error])}</Text> : null}
      {picker.error && picker.retryChoice !== null ? <Pressable accessibilityRole="button" accessibilityLabel={t("settings:language.retryAction")} onPress={() => { void picker.retry(); }} className="min-h-touch justify-center py-sm">
        <Text variant="small" weight="bold">{t("settings:language.retryAction")}</Text>
      </Pressable> : null}
    </PickerDialog> : null}
  </View>;
}
