import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { Switch, View } from "react-native";
import { Text } from "../../components/ui/Text";
import { setTelemetryDisabled } from "./start";
import { state } from "./state";

const subscribe = (listener: () => void) => { state.listeners.add(listener); return () => { state.listeners.delete(listener); }; };

export function TelemetrySetting() {
  const disabled = useSyncExternalStore(subscribe, () => state.disabled, () => true);
  const preferenceError = useSyncExternalStore(subscribe, () => state.preferenceError, () => false);
  const { t } = useTranslation(["settings"]);
  return <View className="gap-md p-lg">
    <Text variant="section-title">{t("settings:telemetry.title")}</Text>
    <Text variant="small" tone="muted">{t("settings:telemetry.description")}</Text>
    <Switch accessibilityLabel={t("settings:telemetry.title")} value={!disabled}
      onValueChange={enabled => { void setTelemetryDisabled(!enabled); }} />
    {preferenceError ? <Text variant="small" tone="danger" accessibilityLiveRegion="polite">{t("settings:telemetry.preferenceError")}</Text> : null}
  </View>;
}
