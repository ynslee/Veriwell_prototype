import { useState } from "react";
import { Platform, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";

import { Text } from "../../../components/ui/Text";
import { colors, spacing, typography } from "../../../constants/tokens";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseView } from "../hooks/useGlucoseView";
import type { GlucoseMeasurement } from "../types";

// Original drawing coordinates, not screen dimensions. SVG scales this drawing
// inside its parent; its original 174dp footprint caps growth on wide screens.
const drawing = { plotX: 156, plotY: 104, extentX: 174 };
const dotRadius = spacing.md / 2;
// SVG marker-outline units, included in the endpoint inset to avoid clipping.
const markerOutline = 2;
const markerInset = dotRadius + markerOutline / 2;
const chartPadding = spacing.md;

export function GlucoseTrendChart({ measurements }: { measurements: GlucoseMeasurement[] }) {
  const { preferredUnit, target: savedTarget } = useGlucose();
  const { convertGlucose, formatGlucose, formatGlucoseTarget, formatTime, getGlucoseStatus, getGlucoseTarget } = useGlucoseView();
  const [plotHeight, setPlotHeight] = useState(0);
  const [labels, setLabels] = useState({ high: { width: 0, height: typography.caption.lineHeight as number }, low: { width: 0, height: typography.caption.lineHeight as number } });
  const labelWidth = Math.max(labels.high.width, labels.low.width);
  const labelHeight = Math.max(labels.high.height, labels.low.height);
  const measureLabel = (position: keyof typeof labels, { nativeEvent: { layout } }: LayoutChangeEvent) => {
    setLabels((current) => current[position].width === layout.width && current[position].height === layout.height ? current : {
      ...current, [position]: { width: layout.width, height: layout.height }
    });
  };
  const recent = measurements.slice(0, 6).reverse();
  const values = recent.map((measurement) => convertGlucose(measurement.value, measurement.unit, preferredUnit));
  const target = getGlucoseTarget(preferredUnit, savedTarget);
  const minimum = Math.min(target.low, ...values);
  const maximum = Math.max(target.high, ...values);
  const yFor = (value: number) => chartPadding + (1 - (value - minimum) / (maximum - minimum)) * (drawing.plotY - chartPadding * 2);
  const firstTime = recent.length ? new Date(recent[0].measuredAt).getTime() : 0;
  const lastTime = recent.length ? new Date(recent[recent.length - 1].measuredAt).getTime() : 0;
  const points = recent.map((measurement, index) => ({
    // Include the outline as well as the fill inside the drawing bounds.
    x: firstTime === lastTime ? drawing.plotX / 2 : markerInset + ((new Date(measurement.measuredAt).getTime() - firstTime) / (lastTime - firstTime)) * (drawing.plotX - markerInset * 2),
    y: yFor(values[index]),
    color: getGlucoseStatus(measurement, savedTarget) === "In range" ? colors.accent : colors.danger
  }));
  const path = points.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");

  return (
    <View accessible accessibilityLabel={`Recent glucose readings in ${preferredUnit}. Target ${formatGlucoseTarget(preferredUnit, savedTarget)}.`}
      className="w-full min-w-0" style={{ maxWidth: drawing.extentX }}>
      <View className="relative flex-row" style={{ paddingVertical: labelHeight / 2 }}>
        <View testID="glucose-trend-plot" className="min-w-0 flex-1"
          style={{ aspectRatio: drawing.plotX / drawing.plotY }}
          onLayout={({ nativeEvent: { layout } }) => setPlotHeight(layout.height)}>
          <Svg accessible={Platform.OS === "web" ? undefined : false}
            aria-hidden={Platform.OS === "web" ? true : undefined}
            width="100%" height="100%" viewBox={`0 0 ${drawing.plotX} ${drawing.plotY}`}>
            {[1, 2, 3].map((tick) => <Line key={tick}
              x1={drawing.plotX * tick / 4} x2={drawing.plotX * tick / 4}
              y1={0} y2={drawing.plotY} stroke={colors.border} opacity={0.5}
              // SVG stroke geometry: retain the original one-unit grid line.
              strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
            {[target.high, target.low].map((value, index) => <Line key={index}
              x1={0} x2={drawing.plotX} y1={yFor(value)} y2={yFor(value)}
              stroke={colors.accent} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />)}
            {/* SVG stroke geometry: preserve the original three-unit trace and two-unit marker outline. */}
            {points.length > 1 ? <Path d={path} fill="none" stroke={colors.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /> : null}
            {points.map((point, index) => <Circle key={index} cx={point.x} cy={point.y} r={dotRadius}
              fill={point.color} stroke={colors.surface} strokeWidth={markerOutline} />)}
          </Svg>
        </View>
        <View className="ml-xs" style={{ width: labelWidth }} />
        {/* Half a label of padding above/below the plot keeps scaled text inside the canvas. */}
        <Text variant="caption" weight="extrabold" tone="danger" constrained className="absolute right-0"
          onLayout={(event) => measureLabel("high", event)} style={{ opacity: plotHeight ? 1 : 0, top: plotHeight * yFor(target.high) / drawing.plotY }}>{formatGlucose(target.high, preferredUnit)}</Text>
        <Text variant="caption" weight="extrabold" constrained className="absolute right-0"
          onLayout={(event) => measureLabel("low", event)} style={{ color: colors.accent, opacity: plotHeight ? 1 : 0, top: plotHeight * yFor(target.low) / drawing.plotY }}>{formatGlucose(target.low, preferredUnit)}</Text>
      </View>
      <View className="mt-xs flex-row flex-wrap justify-between gap-xs">
        <Text variant="caption" weight="bold" tone="muted" constrained>{recent.length ? formatTime(recent[0].measuredAt) : ""}</Text>
        <Text variant="caption" weight="bold" tone="muted" constrained>{recent.length > 1 ? formatTime(recent[recent.length - 1].measuredAt) : ""}</Text>
      </View>
    </View>
  );
}
