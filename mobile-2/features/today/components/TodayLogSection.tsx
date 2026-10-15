import { Pressable, Text, View } from "react-native";

import { colors } from "../../../constants/theme";
import { useGlucose } from "../../glucose/hooks/GlucoseProvider";
import { useGlucoseView } from "../../glucose/hooks/useGlucoseView";
import type { GlucoseMeasurement } from "../../glucose/types";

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
            onOpenHistory={onOpenHistory}
          />
        ))}
      </View>
    </>
  );
}

function LogRow({
  measurement,
  onOpenHistory
}: {
  measurement: GlucoseMeasurement;
  onOpenHistory: () => void;
}) {
  const { preferredUnit } = useGlucose();
  const { formatMeasurementValue, formatTime, glucoseContextLabels } = useGlucoseView();
  return (
    <Pressable
      accessibilityLabel={`Glucose measurement ${formatMeasurementValue(
        measurement, preferredUnit
      )} ${preferredUnit}`}
      accessibilityRole="button"
      onPress={onOpenHistory}
      className="min-h-[82px] flex-row items-center gap-md border-b border-border px-lg py-md"
    >
      <View className="h-[52px] w-[52px] items-center justify-center rounded-md bg-surface-muted">
        <View className="h-[20px] w-[20px] rotate-45 rounded-bl-[10px] rounded-br-[10px] rounded-tl-[10px] bg-danger" />
      </View>
      <View className="flex-1 gap-xs">
        <Text className="text-[16px] font-black text-text">
          {formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}
        </Text>
        <Text className="text-[14px] font-semibold text-text-muted">
          {formatTime(measurement.measuredAt)} - {glucoseContextLabels[measurement.context]}
        </Text>
      </View>
      <Text className="text-[24px] font-bold text-disabled">{">"}</Text>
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
        <View className="relative h-[36px] w-[36px] items-center justify-center rounded-[18px] border-2 border-border bg-surface">
          <View className="absolute left-[8px] top-[9px] h-[14px] w-[8px] rotate-[-30deg] rounded-[7px] bg-accent" />
          <View className="absolute right-[9px] top-[10px] h-[13px] w-[8px] rotate-[28deg] rounded-[7px] bg-accent" />
          <View className="absolute bottom-[9px] left-[12px] h-[8px] w-[8px] rounded-[4px] bg-danger" />
          <View className="absolute right-[10px] top-[8px] h-[7px] w-[7px] rounded-[4px] bg-orange" />
          <View className="absolute bottom-[8px] right-[13px] h-[7px] w-[12px] rounded-[6px] bg-orange" />
        </View>
      </View>
      <View className="flex-1 gap-xs">
        <Text className="text-[16px] font-black text-text">Breakfast</Text>
        <Text className="text-[14px] font-semibold text-text-muted">7:15 AM - 45g carbs</Text>
      </View>
      <Text className="text-[24px] font-bold text-disabled">{">"}</Text>
    </Pressable>
  );
}

const cardShadow = {
  elevation: 3,
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.07,
  shadowRadius: 16
};
