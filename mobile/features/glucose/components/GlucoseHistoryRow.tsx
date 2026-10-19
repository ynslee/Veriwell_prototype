import { Pressable, StyleSheet, Text, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";
import type { GlucoseMeasurement } from "../types";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseView } from "../hooks/useGlucoseView";
import AppIcon from "../../../components/icons/AppIcon";

export function GlucoseHistoryRow({
  measurement,
  onPress,
  showLine
}: {
  measurement: GlucoseMeasurement;
  onPress: () => void;
  showLine: boolean;
}) {
  const { preferredUnit } = useGlucose();
  const { formatTime, formatMeasurementValue, glucoseContextLabels } = useGlucoseView();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Edit glucose reading ${measurement.id}`} onPress={onPress} className="min-h-[74px] flex-row items-start px-lg pt-md">
      <Text className="w-[68px] pt-sm text-[15px] font-bold text-text-muted">{formatTime(measurement.measuredAt)}</Text>
      <View className="min-h-[62px] w-[40px] items-center">
        <View className="h-[36px] w-[36px] items-center justify-center rounded-[18px] bg-[#FEEEEE]">
          <AppIcon name="glucose" size={22} color="#F97066" />
        </View>
        {showLine ? <View className="w-[1px] flex-1 bg-border" /> : null}
      </View>
      <View className="min-h-[62px] flex-1 gap-xs border-b border-border pt-sm" style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>
        <Text className="text-base font-black text-text">
          {formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}
        </Text>
        <Text className="text-[14px] font-semibold text-text-muted">{glucoseContextLabels[measurement.context]}</Text>
      </View>
      <CaretRightIcon size={20} color="#98A2B3" style={{ marginTop: 4 }} />
    </Pressable>
  );
}
