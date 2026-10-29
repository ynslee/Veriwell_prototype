import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";
import type { GlucoseMeasurement } from "../types";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseView } from "../hooks/useGlucoseView";
import AppIcon from "../../../components/icons/AppIcon";
import { Text } from "../../../components/ui/Text";
import { colors, sizing, spacing } from "../../../constants/tokens";

export function GlucoseHistoryRow({
  measurement,
  onPress,
  showLine,
  readOnly = false
}: {
  measurement: GlucoseMeasurement;
  onPress: () => void;
  showLine: boolean;
  readOnly?: boolean;
}) {
  const { t } = useTranslation(["glucose"]);
  const { preferredUnit } = useGlucose();
  const { formatTime, formatMeasurementValue, glucoseContextLabels } = useGlucoseView();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={readOnly ? t("glucose:details.viewReadingLabel", { id: measurement.id }) : t("glucose:details.editReadingLabel", { id: measurement.id })} onPress={onPress} className="min-h-touch flex-row flex-wrap items-start gap-sm px-lg pt-md">
      <Text variant="body" weight="bold" tone="muted" constrained className="max-w-full shrink pt-sm" style={{ fontVariant: ["tabular-nums"] }}>{formatTime(measurement.measuredAt)}</Text>
      <View className="min-w-0 flex-1 basis-2/3 flex-row items-stretch gap-xs">
        <View className="w-3xl shrink-0 items-center">
          <View className="size-icon-hero shrink-0 items-center justify-center rounded-full bg-glucose-icon-surface">
            <AppIcon name="glucose" size={sizing["icon-md"]} color={colors.glucoseIcon} />
          </View>
          {/* A device hairline keeps the timeline connector visible without a fixed dp width. */}
          {showLine ? <View className="flex-1 bg-border" style={{ width: StyleSheet.hairlineWidth }} /> : null}
        </View>
        <View className="min-h-5xl min-w-0 flex-1 gap-xs border-b border-border pb-md pt-sm" style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>
          <Text variant="small" weight="black" constrained>
            {formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}
          </Text>
          <Text variant="small" weight="semibold" tone="muted">{glucoseContextLabels[measurement.context]}</Text>
        </View>
        <CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} style={{ marginTop: spacing.xs }} />
      </View>
    </Pressable>
  );
}
