import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useTimePreferences } from "../hooks/useTimePreferences";
import { Text } from "./ui/Text";

export function TimeFormatSetting() {
  const { t } = useTranslation(["settings"]);
  const { timeFormat, setTimeFormat, error } = useTimePreferences();
  return <View className="gap-md p-lg">
    <Text variant="small" weight="semibold" tone="muted">{t("settings:time.description")}</Text>
    <View className="flex-row flex-wrap gap-sm">
      {(["24h", "12h"] as const).map((format) => <Pressable key={format} accessibilityRole="radio"
        accessibilityLabel={format === "24h" ? t("settings:time.twentyFourHourLabel") : t("settings:time.twelveHourLabel")}
        accessibilityState={{ checked: timeFormat === format }} onPress={() => setTimeFormat(format)}
        className={`min-h-touch min-w-0 flex-1 basis-1/3 items-center justify-center rounded-md border px-md py-sm ${timeFormat === format ? "border-primary bg-primary" : "border-border bg-surface"}`}>
        <Text variant="small" weight="bold" constrained tone={timeFormat === format ? "inverse" : "default"} className="text-center">{format === "24h" ? t("settings:time.twentyFourHourOption") : t("settings:time.twelveHourOption")}</Text>
      </Pressable>)}
    </View>
    {error ? <Text accessibilityLiveRegion="polite" variant="small" tone="danger">{error}</Text> : null}
  </View>;
}
