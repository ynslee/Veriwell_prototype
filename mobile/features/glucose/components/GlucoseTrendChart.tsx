import { Text, View } from "react-native";

import { colors } from "../../../constants/theme";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseView } from "../hooks/useGlucoseView";
import type { GlucoseMeasurement } from "../types";

const chartWidth = 156;
const chartHeight = 104;
const chartPadding = 12;

export function GlucoseTrendChart({
  measurements
}: {
  measurements: GlucoseMeasurement[];
}) {
  const { preferredUnit, target: savedTarget } = useGlucose();
  const {
    convertGlucose,
    formatGlucose,
    formatGlucoseTarget,
    formatTime,
    getGlucoseStatus,
    getGlucoseTarget
  } = useGlucoseView();
  const recent = measurements.slice(0, 6).reverse();
  const values = recent.map((measurement) => convertGlucose(measurement.value, measurement.unit, preferredUnit));
  const target = getGlucoseTarget(preferredUnit, savedTarget);
  const minimum = Math.min(target.low, ...values);
  const maximum = Math.max(target.high, ...values);
  const yFor = (value: number) => chartPadding + (1 - (value - minimum) / (maximum - minimum)) * (chartHeight - chartPadding * 2);
  const firstTime = recent.length ? new Date(recent[0].measuredAt).getTime() : 0;
  const lastTime = recent.length ? new Date(recent[recent.length - 1].measuredAt).getTime() : 0;
  const points = recent.map((measurement, index) => ({
    x: firstTime === lastTime ? chartWidth / 2 : ((new Date(measurement.measuredAt).getTime() - firstTime) / (lastTime - firstTime)) * chartWidth,
    y: yFor(values[index]),
    color: getGlucoseStatus(measurement, savedTarget) === "In range" ? colors.accent : colors.danger
  }));

  return (
    <View accessible accessibilityLabel={`Recent glucose readings in ${preferredUnit}. Target ${formatGlucoseTarget(preferredUnit, savedTarget)}.`} className="relative ml-xs h-[128px] w-[174px]">
      <View className="absolute left-[39px] top-[12px] h-[104px] w-[1px] bg-border opacity-50" />
      <View className="absolute left-[78px] top-[12px] h-[104px] w-[1px] bg-border opacity-50" />
      <View className="absolute left-[117px] top-[12px] h-[104px] w-[1px] bg-border opacity-50" />
      <View className="absolute left-0 w-[156px] border-t border-dashed border-accent" style={{ top: yFor(target.high) }} />
      <View className="absolute left-0 w-[156px] border-t border-dashed border-accent" style={{ top: yFor(target.low) }} />
      <Text className="absolute right-0 text-[11px] font-extrabold text-danger" style={{ top: yFor(target.high) - 8 }}>{formatGlucose(target.high, preferredUnit)}</Text>
      <Text className="absolute right-0 text-[11px] font-extrabold text-accent" style={{ top: yFor(target.low) - 8 }}>{formatGlucose(target.low, preferredUnit)}</Text>

      {points.slice(0, -1).map((point, index) => {
        const nextPoint = points[index + 1];
        const length = Math.hypot(nextPoint.x - point.x, nextPoint.y - point.y);
        const angle =
          Math.atan2(nextPoint.y - point.y, nextPoint.x - point.x) * (180 / Math.PI);

        return (
          <View
            key={`${point.x}-${point.y}-${index}`}
            className="absolute h-[3px] rounded-[2px] bg-accent"
            style={{
              left: (point.x + nextPoint.x) / 2 - length / 2,
              top: (point.y + nextPoint.y) / 2,
              transform: [{ rotate: `${angle}deg` }],
              width: length
            }}
          />
        );
      })}

      {points.map((point, index) => (
        <View
          key={`${point.x}-${point.y}-dot-${index}`}
          className="absolute h-[12px] w-[12px] rounded-[6px] border-2 border-surface"
          style={{ left: point.x - 6, top: point.y - 6, backgroundColor: point.color }}
        />
      ))}

      <View className="absolute bottom-0 left-0 w-[156px] flex-row justify-between">
        <Text className="text-[11px] font-bold text-text-muted">{recent.length ? formatTime(recent[0].measuredAt) : ""}</Text>
        <Text className="text-[11px] font-bold text-text-muted">{recent.length > 1 ? formatTime(recent[recent.length - 1].measuredAt) : ""}</Text>
      </View>
    </View>
  );
}
