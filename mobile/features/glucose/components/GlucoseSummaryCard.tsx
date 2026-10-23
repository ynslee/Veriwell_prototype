import { ActivityIndicator, Pressable, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, shadows, sizing } from "../../../constants/tokens";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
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
  const { formatGlucoseTarget, formatMeasurementValue, formatTime } = useGlucoseView();
  // Classes cannot detect system font scale. Give enlarged readouts the whole row.
  const { fontScale } = useBreakpoint();
  const stackReadout = fontScale > 1;

  return (
    <View className="mb-lg rounded-md border border-border bg-surface p-lg" style={cardShadow}>
      {loading ? <ActivityIndicator accessibilityLabel="Loading glucose readings" /> : null}
      {error ? (
        <View className="mb-lg gap-sm">
          <Text accessibilityLiveRegion="polite" variant="small" tone="danger">Could not refresh glucose readings. {error}</Text>
          {onRetry ? <Pressable accessibilityRole="button" onPress={onRetry} disabled={loading} className="min-h-touch-compact justify-center">
            <Text variant="small" weight="bold" tone="primary">Retry</Text>
          </Pressable> : null}
        </View>
      ) : null}
      {latestMeasurement ? (
        <>
          <View className="mb-lg flex-row flex-wrap items-center justify-between gap-sm">
            <Text variant="section-title" weight="extrabold">Glucose</Text>
            <Text variant="body" weight="bold" tone="muted">
              {formatTime(latestMeasurement.measuredAt)}
            </Text>
          </View>

          <View className="flex-row flex-wrap items-center justify-between gap-sm">
            <View className={`min-w-0 flex-1 ${stackReadout ? "basis-full" : "basis-1/3"}`}>
              <View className="mb-lg flex-row flex-wrap items-baseline gap-sm">
                <Text variant="metric" constrained weight="black">
                  {formatMeasurementValue(latestMeasurement, preferredUnit)}
                </Text>
                <Text variant="body-lg" weight="bold" tone="muted" constrained>{preferredUnit}</Text>
              </View>

              <View className="mb-sm flex-row items-center gap-sm">
                <View className="size-sm shrink-0 rounded-full" style={{ backgroundColor: statusColor }} />
                <Text variant="body" weight="extrabold" className="min-w-0 flex-1" style={{ color: statusColor }}>
                  {glucoseStatus}
                </Text>
              </View>

              <Text variant="caption" weight="bold" tone="muted" constrained>Target: {formatGlucoseTarget(preferredUnit, target)}</Text>
            </View>

            <Pressable
              accessibilityLabel="View glucose history"
              accessibilityRole="button"
              onPress={onViewHistory}
              className={`min-h-touch min-w-0 flex-1 flex-row items-center gap-xs ${stackReadout ? "basis-full" : "basis-1/2"}`}
            >
              <View className="min-w-0 flex-1 items-end">
                <GlucoseTrendChart measurements={measurements} />
              </View>
              <View className="size-icon-xl shrink-0 items-center justify-center rounded-full bg-surface-muted">
                <CaretRightIcon size={sizing["icon-md"]} color={colors.textMuted} />
              </View>
            </Pressable>
          </View>
        </>
      ) : !loading && !error ? (
        <EmptyState
          title="No measurements yet."
          action={
            <PrimaryButton
              accessibilityLabel="Add your first glucose measurement"
              label="Add glucose"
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
