import { Pressable, Text, View } from "react-native";

import { EmptyState } from "../../../components/EmptyState";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { colors } from "../../../constants/theme";
import type { GlucoseMeasurement, GlucoseTarget, GlucoseUnit } from "../types";
import { useGlucoseView } from "../hooks/useGlucoseView";
import { GlucoseTrendChart } from "./GlucoseTrendChart";

interface GlucoseSummaryCardProps {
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
                <Text className="text-[22px] font-bold leading-[24px] text-text-muted">{">"}</Text>
              </View>
              <GlucoseTrendChart measurements={measurements} />
            </Pressable>
          </View>
        </>
      ) : (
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
      )}
    </View>
  );
}

const cardShadow = {
  elevation: 3,
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.07,
  shadowRadius: 16
};
