import { Pressable, Text, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";

import { useGlucose } from "../../glucose/hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../../glucose/hooks/useGlucoseView";
import type { GlucoseMeasurement } from "../../glucose/types";
import AppIcon from "../../../components/icons/AppIcon";
import { colors } from "../../../constants/theme";

interface TodayLogSectionProps {
  measurements: GlucoseMeasurement[];
  onOpenHistory: () => void;
}

export function TodayLogSection({ measurements, onOpenHistory }: TodayLogSectionProps) {
  return (
    <>
      <View className="mb-md flex-row items-center justify-between px-sm">
        <Text className="text-[18px] font-black text-text">Today log</Text>
        <Pressable
          accessibilityLabel="See all glucose history"
          accessibilityRole="button"
          onPress={onOpenHistory}
        >
          <Text className="text-[16px] font-black text-primary">See all</Text>
        </Pressable>
      </View>

      <View className="overflow-hidden rounded-md border border-border bg-surface" style={cardShadow}>
        <MealLogRow onOpenHistory={onOpenHistory} />
        {measurements.slice(0, 2).map((measurement) => (
          <LogRow
            key={measurement.id}
            measurement={measurement}
          />
        ))}
      </View>
    </>
  );
}

function LogRow({
  measurement
}: {
  measurement: GlucoseMeasurement;
}) {
  const { preferredUnit } = useGlucose();
  const router = useGlucoseNavigation();
  const { formatMeasurementValue, formatTime, glucoseContextLabels } = useGlucoseView();
  return (
    <Pressable
      accessibilityLabel={`Glucose measurement ${formatMeasurementValue(
        measurement, preferredUnit
      )} ${preferredUnit}`}
      accessibilityRole="button"
      onPress={() => router.push({ pathname: "/glucose/[id]", params: { id: measurement.id } })}
      className="min-h-[82px] flex-row items-center gap-md border-b border-border px-lg py-md"
    >
      <View className="h-[52px] w-[52px] items-center justify-center rounded-md bg-surface-muted">
        <AppIcon name="glucose" size={24} color={colors.danger} />
      </View>
      <View className="flex-1 gap-xs">
        <Text className="text-[16px] font-black text-text">
          {formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}
        </Text>
        <Text className="text-[14px] font-semibold text-text-muted">
          {formatTime(measurement.measuredAt)} - {glucoseContextLabels[measurement.context]}
        </Text>
      </View>
      <CaretRightIcon size={20} color={colors.disabled} />
    </Pressable>
  );
}

function MealLogRow({ onOpenHistory }: { onOpenHistory: () => void }) {
  return (
    <Pressable
      accessibilityLabel="Breakfast, 7:15 AM, 45 grams carbs"
      accessibilityRole="button"
      onPress={onOpenHistory}
      className="min-h-[82px] flex-row items-center gap-md border-b border-mock-border bg-mock-surface px-lg py-md opacity-[0.72]"
    >
      <View className="h-[52px] w-[52px] items-center justify-center overflow-hidden rounded-md bg-surface-muted">
        <AppIcon name="meal" size={28} color={colors.accent} />
      </View>
      <View className="flex-1 gap-xs">
        <Text className="text-[16px] font-black text-text">Breakfast</Text>
        <Text className="text-[14px] font-semibold text-text-muted">7:15 AM - 45g carbs</Text>
      </View>
      <CaretRightIcon size={20} color={colors.disabled} />
    </Pressable>
  );
}

const cardShadow = {
  boxShadow: "0px 8px 16px rgba(16, 24, 40, 0.07)"
};
