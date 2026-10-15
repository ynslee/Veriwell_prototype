import { StyleSheet, Text, View } from "react-native";

import { colors, spacing } from "../../../constants/theme";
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
    <View accessible accessibilityLabel={`Recent glucose readings in ${preferredUnit}. Target ${formatGlucoseTarget(preferredUnit, savedTarget)}.`} style={styles.sparkline}>
      <View style={styles.chartGridLineFirst} />
      <View style={styles.chartGridLineSecond} />
      <View style={styles.chartGridLineThird} />
      <View style={[styles.guideLine, { top: yFor(target.high) }]} />
      <View style={[styles.guideLine, { top: yFor(target.low) }]} />
      <Text style={[styles.rangeLabel, styles.rangeLabelHigh, { top: yFor(target.high) - 8 }]}>{formatGlucose(target.high, preferredUnit)}</Text>
      <Text style={[styles.rangeLabel, styles.rangeLabelLow, { top: yFor(target.low) - 8 }]}>{formatGlucose(target.low, preferredUnit)}</Text>

      {points.slice(0, -1).map((point, index) => {
        const nextPoint = points[index + 1];
        const length = Math.hypot(nextPoint.x - point.x, nextPoint.y - point.y);
        const angle =
          Math.atan2(nextPoint.y - point.y, nextPoint.x - point.x) * (180 / Math.PI);

        return (
          <View
            key={`${point.x}-${point.y}-${index}`}
            style={[
              styles.sparkSegment,
              {
                left: (point.x + nextPoint.x) / 2 - length / 2,
                top: (point.y + nextPoint.y) / 2,
                transform: [{ rotate: `${angle}deg` }],
                width: length
              }
            ]}
          />
        );
      })}

      {points.map((point, index) => (
        <View
          key={`${point.x}-${point.y}-dot-${index}`}
          style={[
            styles.sparkDot,
            {
              left: point.x - 6,
              top: point.y - 6,
              backgroundColor: point.color
            }
          ]}
        />
      ))}

      <View style={styles.chartLabels}>
        <Text style={styles.chartLabel}>{recent.length ? formatTime(recent[0].measuredAt) : ""}</Text>
        <Text style={styles.chartLabel}>{recent.length > 1 ? formatTime(recent[recent.length - 1].measuredAt) : ""}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sparkline: {
    height: 128,
    marginLeft: spacing.xs,
    position: "relative",
    width: chartWidth + 18
  },
  chartGridLineFirst: {
    backgroundColor: colors.border,
    height: chartHeight,
    left: 39,
    opacity: 0.5,
    position: "absolute",
    top: 12,
    width: 1
  },
  chartGridLineSecond: {
    backgroundColor: colors.border,
    height: chartHeight,
    left: 78,
    opacity: 0.5,
    position: "absolute",
    top: 12,
    width: 1
  },
  chartGridLineThird: {
    backgroundColor: colors.border,
    height: chartHeight,
    left: 117,
    opacity: 0.5,
    position: "absolute",
    top: 12,
    width: 1
  },
  guideLine: {
    borderColor: colors.accent,
    borderStyle: "dashed",
    borderTopWidth: 1,
    left: 0,
    position: "absolute",
    width: chartWidth
  },
  guideLineTop: {
    top: chartPadding
  },
  guideLineBottom: {
    top: chartHeight - chartPadding
  },
  rangeLabel: {
    fontSize: 11,
    fontWeight: "800",
    position: "absolute",
    right: 0
  },
  rangeLabelHigh: {
    color: colors.danger,
    top: 4
  },
  rangeLabelLow: {
    color: colors.accent,
    top: chartHeight - 20
  },
  sparkSegment: {
    backgroundColor: colors.accent,
    borderRadius: 2,
    height: 3,
    position: "absolute"
  },
  sparkDot: {
    backgroundColor: colors.accent,
    borderColor: colors.surface,
    borderRadius: 6,
    borderWidth: 2,
    height: 12,
    position: "absolute",
    width: 12
  },
  chartLabels: {
    bottom: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    left: 0,
    position: "absolute",
    width: chartWidth
  },
  chartLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "700"
  }
});
