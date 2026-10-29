import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, shadows, sizing } from "../../../constants/tokens";
import { EmptyState } from "../../../components/EmptyState";
import { PrimaryButton } from "../../../components/PrimaryButton";
import type { GlucoseMeasurement, GlucoseTarget, GlucoseUnit } from "../types";
import { useGlucoseView } from "../hooks/useGlucoseView";
import { GlucoseTrendChart } from "./GlucoseTrendChart";

interface GlucoseSummaryCardProps {
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  glucoseStatus: string | null;
  latestMeasurement: GlucoseMeasurement | null;
  measurements: GlucoseMeasurement[];
  onAddGlucose: () => void;
  onViewHistory: () => void;
  preferredUnit: GlucoseUnit;
  statusColor: string;
  target: GlucoseTarget;
}

export function GlucoseSummaryCard({
  loading = false,
  error,
  onRetry,
  glucoseStatus,
  latestMeasurement,
  measurements,
  onAddGlucose,
  onViewHistory,
  preferredUnit,
  statusColor,
  target
}: GlucoseSummaryCardProps) {
  const { t } = useTranslation(["glucose","common"]);
  const { getGlucoseStatusLabel, formatGlucoseTarget, formatMeasurementValue, formatTime } = useGlucoseView();

  return (
    <View className="mb-lg rounded-md border border-border bg-surface p-lg" style={cardShadow}>
      {loading ? <ActivityIndicator accessibilityLabel={t("glucose:summary.loadingLabel")} /> : null}
      {error ? (
        <View className="mb-lg gap-sm">
          <Text accessibilityLiveRegion="polite" variant="small" tone="danger">{t("glucose:summary.refreshErrorMessage", { error })}</Text>
          {onRetry ? <Pressable accessibilityRole="button" onPress={onRetry} disabled={loading} className="min-h-touch-compact justify-center">
            <Text variant="small" weight="bold" tone="primary">{t("common:actions.retry")}</Text>
          </Pressable> : null}
        </View>
      ) : null}
      {latestMeasurement ? (
        <>
          <View className="mb-lg flex-row flex-wrap items-center justify-between gap-sm">
            <Text variant="section-title" weight="extrabold">{t("glucose:summary.title")}</Text>
            <Text variant="body" weight="bold" tone="muted">
              {formatTime(latestMeasurement.measuredAt)}
            </Text>
          </View>

          <View className="flex-row flex-wrap items-center justify-between gap-sm">
            <View className="min-w-0 flex-1">
              <View className="mb-lg flex-row flex-wrap items-baseline gap-sm">
                <Text variant="metric" constrained weight="black">
                  {formatMeasurementValue(latestMeasurement, preferredUnit)}
                </Text>
                <Text variant="body-lg" weight="bold" tone="muted" constrained>{preferredUnit}</Text>
              </View>

              <View className="mb-sm flex-row items-center gap-sm">
                <View className="size-sm shrink-0 rounded-full" style={{ backgroundColor: statusColor }} />
                <Text variant="body" weight="extrabold" className="min-w-0 flex-1" style={{ color: statusColor }}>
                  {getGlucoseStatusLabel(glucoseStatus)}
                </Text>
              </View>

              <Text variant="caption" weight="bold" tone="muted" constrained>{t("glucose:summary.targetLabel", { range: formatGlucoseTarget(preferredUnit, target) })}</Text>
            </View>

            <Pressable
              accessibilityLabel={t("glucose:summary.historyLabel")}
              accessibilityRole="button"
              onPress={onViewHistory}
              className="size-touch shrink-0 items-center justify-center"
            >
              {/*TODO: Decided on the presence of the button*/}
              <View className="size-icon-xl shrink-0 items-center justify-center rounded-full bg-danger/20">
                <CaretRightIcon size={sizing["icon-md"]} color={colors.danger} />
              </View>
            </Pressable>
          </View>
          <View className="mt-lg">
            <GlucoseTrendChart measurements={measurements} />
          </View>
        </>
      ) : !loading && !error ? (
        <EmptyState
          title={t("glucose:summary.emptyMessage")}
          action={
            <PrimaryButton
              accessibilityLabel={t("glucose:summary.firstEntryLabel")}
              label={t("glucose:summary.addButton")}
              onPress={onAddGlucose}
              variant="secondary"
            />
          }
        />
      ) : null}
    </View>
  );
}

const cardShadow = {
  boxShadow: shadows.card
};
