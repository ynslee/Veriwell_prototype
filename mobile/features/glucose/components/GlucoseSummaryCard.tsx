import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";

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

  return (
    <View className="mb-lg rounded-md border border-border bg-surface p-lg" style={cardShadow}>
      {loading ? <ActivityIndicator accessibilityLabel="Loading glucose readings" /> : null}
      {error ? (
        <View className="mb-lg gap-sm">
          <Text accessibilityLiveRegion="polite" className="text-base text-danger">Could not refresh glucose readings. {error}</Text>
          {onRetry ? <Pressable accessibilityRole="button" onPress={onRetry} disabled={loading} className="min-h-[44px] justify-center">
            <Text className="font-bold text-primary">Retry</Text>
          </Pressable> : null}
        </View>
      ) : null}
      {latestMeasurement ? (
        <>
          <View className="mb-lg flex-row items-center justify-between">
            <Text className="text-[18px] font-extrabold text-text">Glucose</Text>
            <Text className="text-[15px] font-bold text-text-muted">
              {formatTime(latestMeasurement.measuredAt)}
            </Text>
          </View>

          <View className="flex-row flex-wrap items-center justify-between gap-sm">
            <View className="min-w-[96px] flex-1">
              <View className="mb-lg flex-row flex-wrap items-baseline gap-sm">
                <Text className="text-[44px] font-black leading-[48px] text-text">
                  {formatMeasurementValue(latestMeasurement, preferredUnit)}
                </Text>
                <Text className="text-[16px] font-bold text-text-muted">{preferredUnit}</Text>
              </View>

              <View className="mb-sm flex-row items-center gap-sm">
                <View className="h-[10px] w-[10px] rounded-[5px]" style={{ backgroundColor: statusColor }} />
                <Text className="text-[15px] font-extrabold" style={{ color: statusColor }}>
                  {glucoseStatus}
                </Text>
              </View>

              <Text className="text-[13px] font-bold text-text-muted">Target: {formatGlucoseTarget(preferredUnit, target)}</Text>
            </View>

            <Pressable
              accessibilityLabel="View glucose history"
              accessibilityRole="button"
              onPress={onViewHistory}
              className="relative min-h-[128px] min-w-[166px]"
            >
              <View className="absolute left-[-42px] top-[30px] z-20 h-[36px] w-[36px] items-center justify-center rounded-[18px] bg-surface-muted">
                <CaretRightIcon size={22} color="#667085" />
              </View>
              <GlucoseTrendChart measurements={measurements} />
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
  boxShadow: "0px 8px 16px rgba(16, 24, 40, 0.07)"
};
