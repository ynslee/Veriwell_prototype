import { GlucoseDetailsHeader } from "./details/GlucoseDetailsHeader";
import { formatList } from "../../../src/i18n/format";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";

export function RemoteGlucoseDetails({ measurementId }: { measurementId?: string }) {
  const { t } = useTranslation(["glucose","common"]);
  const { measurements, preferredUnit, historyLoading, historyError } = useGlucose();
  const { formatDateTime, formatMeasurementValue, glucoseContextLabels } = useGlucoseView();
  const router = useGlucoseNavigation();
  const measurement = measurements.find(item => item.id === measurementId);
  return (
    <ScreenContainer maxWidth="form" edges={["top", "right", "bottom", "left"]}>
      <GlucoseDetailsHeader onClose={() => router.back()} readOnly />
      {historyLoading ? <ActivityIndicator accessibilityLabel={t("glucose:details.loadingLabel")} /> : null}
      {!measurement && !historyLoading ? (
        <Text variant="small" tone="muted" className="mb-lg">
          {historyError ?? t("glucose:details.notLoadedMessage")}
        </Text>
      ) : null}
      {measurement ? (
        <View className="mb-lg gap-md rounded-md border border-border bg-surface p-lg">
          <Text variant="headline" constrained>{formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}</Text>
          <Text variant="small">{glucoseContextLabels[measurement.context]}</Text>
          <Text variant="small">{formatDateTime(measurement.measuredAt)}</Text>
          {measurement.tags?.length ? <Text variant="small">{t("glucose:details.tagsLabel", { tags: formatList(measurement.tags) })}</Text> : null}
          {measurement.note ? <Text variant="small">{measurement.note}</Text> : null}
          <Text variant="caption" tone="muted">{t("glucose:details.sourceLabel", { source: measurement.source === "manual" ? t("glucose:details.manualSource") : t("glucose:details.deviceSource") })}</Text>
          {measurement.source === "device" ? <Text variant="caption" tone="muted">{t("glucose:details.readOnlyMessage")}</Text> : null}
        </View>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:details.closeLabel")} onPress={() => router.back()} className="min-h-touch-compact items-center justify-center">
        <Text variant="small" weight="bold" tone="primary" constrained>{t("common:actions.back")}</Text>
      </Pressable>
    </ScreenContainer>
  );
}
