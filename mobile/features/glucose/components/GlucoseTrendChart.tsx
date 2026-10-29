import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Platform, Pressable, StyleSheet, View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";

import { Text } from "../../../components/ui/Text";
import { appConfig } from "../../../constants/appConfig";
import { colors, fontScaling, sizing, spacing, typography } from "../../../constants/tokens";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { positionChartLabels } from "../../../utils/chartLabels";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";
import { useGlucoseChart } from "../hooks/useGlucoseChart";
import type { GlucoseMeasurement } from "../types";

// Retain the chart's original 104-unit vertical drawing space; fit its parent
// width and scale the vertical space with accessible text.
const drawingHeight = 104;
const dotRadius = spacing.md / 2;
// Original SVG stroke geometry: two-unit marker outlines and three-unit traces.
const markerOutline = 2;
const chartPadding = spacing.md;

export function GlucoseTrendChart({ measurements }: { measurements: GlucoseMeasurement[] }) {
  const { t } = useTranslation(["glucose"]);
  const { preferredUnit, target: savedTarget, isRemote } = useGlucose();
  const router = useGlucoseNavigation();
  const { convertGlucose, formatGlucose, getGlucoseStatus, getGlucoseTarget } = useGlucoseView();
  const window = useGlucoseChart(measurements);
  const windowHours = window.duration / (60 * 60 * 1000);
  const { fontScale } = useBreakpoint();
  const [parentWidth, setParentWidth] = useState(0);
  const [sizes, setSizes] = useState<Record<string, { width: number; height: number }>>({});
  const scale = Math.min(fontScale, fontScaling.constrainedMax);
  const target = getGlucoseTarget(preferredUnit, savedTarget);
  const values = window.measurements.map((measurement) => convertGlucose(measurement.value, measurement.unit, preferredUnit));
  const valueLabels = values.map((value) => formatGlucose(value, preferredUnit));
  const targetLabels = [formatGlucose(target.high, preferredUnit), formatGlucose(target.low, preferredUnit)];
  const strings = [...new Set([...valueLabels, ...window.ticks.map((tick) => tick.label), ...targetLabels])];
  // Allow for native glyph/layout rounding so a final digit never wraps or clips.
  const measuredWidthOf = (text: string) => (sizes[text]?.width ?? text.length * typography.caption.size * scale) + spacing.xs;
  const canvasWidth = parentWidth;
  const targetWidth = Math.min(canvasWidth, Math.max(...targetLabels.map(measuredWidthOf)));
  const plotWidth = Math.max(0, canvasWidth - targetWidth - spacing.sm);
  const widthOf = (text: string) => Math.min(plotWidth, measuredWidthOf(text));
  const valueWidth = Math.max(0, ...valueLabels.map(widthOf));
  const timeWidth = Math.max(0, ...window.ticks.map((tick) => widthOf(tick.label)));
  const labelHeight = Math.max(typography.caption.lineHeight * scale, ...strings.map((text) => sizes[text]?.height ?? 0));
  const plotHeight = drawingHeight * scale;
  const minimum = Math.min(target.low, ...values);
  const maximum = Math.max(target.high, ...values);
  const range = maximum - minimum || 1;
  const yFor = (value: number) => chartPadding + (1 - (value - minimum) / range) * (plotHeight - chartPadding * 2);
  const xFor = (timestamp: number) => Math.min(chartPadding, plotWidth / 2) + (timestamp - window.start) / window.duration * Math.max(0, plotWidth - chartPadding * 2);
  const points = parentWidth > 0 ? window.measurements.map((measurement, index) => ({
    id: measurement.id,
    readOnly: isRemote && measurement.source !== "manual",
    x: xFor(Date.parse(measurement.measuredAt)),
    y: yFor(values[index]),
    color: !appConfig.isMedicalDevice ? colors.textMuted
      : getGlucoseStatus(measurement, savedTarget) === "In range" ? colors.accent : colors.danger
  })) : [];
  const valueBoxes = positionChartLabels(points.map((point) => ({ ...point, y: point.y - labelHeight - spacing.sm })), valueWidth, labelHeight, plotWidth, spacing.xs, "up");
  const timeBoxes = positionChartLabels(window.ticks.map((tick) => ({ id: String(tick.timestamp), x: xFor(tick.timestamp), y: 0 })), timeWidth, labelHeight, plotWidth, spacing.xs, "down");
  const plotTop = Math.max(labelHeight / 2, ...valueBoxes.map((box) => -box.top)) + spacing.xs;
  const timeTop = plotTop + plotHeight + spacing.sm;
  const canvasHeight = timeTop + Math.max(labelHeight, ...timeBoxes.map((box) => box.top + box.height));
  const touchSize = sizing["touch-compact"];
  const pointTarget = (point: typeof points[number]) => ({
    left: Math.max(0, Math.min(point.x - touchSize / 2, canvasWidth - touchSize)),
    top: Math.max(0, Math.min(plotTop + point.y - touchSize / 2, canvasHeight - touchSize))
  });
  const openPoint = (point: typeof points[number], event?: GestureResponderEvent) => {
    let selected = point;
    const touch = event?.nativeEvent;
    // Overlapping enlarged targets must still open the dot nearest the tap.
    // Keyboard/screen-reader activation opens the focused measurement directly.
    if (touch && !("detail" in touch && touch.detail === 0) && Number.isFinite(touch.locationX) && Number.isFinite(touch.locationY)) {
      const target = pointTarget(point);
      const x = target.left + touch.locationX;
      const y = target.top + touch.locationY - plotTop;
      for (const candidate of points) {
        if (Math.hypot(candidate.x - x, candidate.y - y) < Math.hypot(selected.x - x, selected.y - y)) selected = candidate;
      }
    }
    router.push({ pathname: "/glucose/[id]", params: { id: selected.id } });
  };

  return (
    <View testID="glucose-trend-viewport" className="w-full min-w-0"
      onLayout={({ nativeEvent: { layout } }) => setParentWidth(layout.width)}>
      <View className="mb-sm flex-row flex-wrap items-baseline justify-between gap-sm">
        <Text variant="caption" weight="bold" tone="muted">{t("glucose:chart.period", { count: windowHours })}</Text>
        <Text variant="caption" tone="muted">{preferredUnit}</Text>
      </View>
      {parentWidth > 0 ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={{ pointerEvents: "none" }} className="absolute left-0 right-0 top-0 items-start opacity-0">
        {strings.map((text) => <Text key={text} testID={`glucose-chart-measure-${text}`} variant="caption" weight="bold" constrained numberOfLines={1} style={{ maxWidth: plotWidth }}
          onLayout={({ nativeEvent: { layout } }) => {
            // Round up fractional native measurements so a fitted label cannot wrap by a pixel.
            const width = Math.ceil(layout.width);
            const height = Math.ceil(layout.height);
            setSizes((previous) => previous[text]?.width === width && previous[text]?.height === height ? previous
              : { ...previous, [text]: { width, height } });
          }}>{text}</Text>)}
      </View> : null}
      {!window.measurements.length ? <Text variant="caption" tone="muted" className="mb-sm">{t("glucose:chart.emptyMessage", { count: windowHours })}</Text> : null}
      {parentWidth > 0 ? <View accessible={false} accessibilityLabel={t("glucose:chart.chartLabel", { count: windowHours })} className="w-full">
        <View testID="glucose-trend-plot" style={{ width: canvasWidth, height: canvasHeight }}>
          <Svg accessible={Platform.OS === "web" ? undefined : false}
            aria-hidden={Platform.OS === "web" ? true : undefined}
            width={plotWidth} height={canvasHeight} viewBox={`0 0 ${plotWidth} ${canvasHeight}`}>
            {appConfig.isMedicalDevice ? <Rect x={0} y={plotTop + yFor(target.high)} width={plotWidth}
              height={yFor(target.low) - yFor(target.high)} fill={colors.accent} fillOpacity={0.08} /> : null}
            {window.ticks.map((tick) => <Line key={tick.timestamp}
              x1={xFor(tick.timestamp)} x2={xFor(tick.timestamp)}
              y1={plotTop} y2={plotTop + plotHeight} stroke={colors.border} opacity={0.5}
              // Retain a one-unit SVG grid/annotation stroke at every canvas size.
              strokeWidth={1} />)}
            {[target.high, target.low].map((value, index) => <Line key={`target-${index}`}
              x1={0} x2={plotWidth} y1={plotTop + yFor(value)} y2={plotTop + yFor(value)}
              stroke={appConfig.isMedicalDevice ? colors.accent : colors.textMuted} strokeDasharray="3 3" />)}
            {points.map((point, index) => <Line key={`value-${point.id}`}
              x1={point.x} y1={plotTop + point.y} x2={valueBoxes[index].left + valueWidth / 2}
              y2={plotTop + valueBoxes[index].top + labelHeight} stroke={point.color} opacity={0.5} />)}
            {window.ticks.map((tick, index) => <Line key={`time-${tick.timestamp}`}
              x1={xFor(tick.timestamp)} y1={plotTop + plotHeight} x2={timeBoxes[index].left + timeWidth / 2}
              y2={timeTop + timeBoxes[index].top} stroke={colors.border} />)}
            {points.slice(1).map((point, index) => <Path key={`segment-${point.id}`}
              d={`M ${points[index].x} ${plotTop + points[index].y} L ${point.x} ${plotTop + point.y}`}
              fill="none" stroke={point.color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />)}
            {points.map((point) => <Circle key={point.id} cx={point.x} cy={plotTop + point.y} r={dotRadius}
              fill={point.color} stroke={colors.surface} strokeWidth={markerOutline} />)}
          </Svg>
          {points.map((point, index) => <Text key={`value-${point.id}`} testID={`glucose-chart-value-${point.id}`}
            accessible={false}
            variant="caption" weight="bold" constrained numberOfLines={1} className="absolute text-center"
            style={{ color: point.color, left: valueBoxes[index].left, top: plotTop + valueBoxes[index].top, width: valueWidth }}>
            {valueLabels[index]}
          </Text>)}
          {window.ticks.map((tick, index) => <Text key={`time-${tick.timestamp}`} testID={`glucose-chart-tick-${tick.timestamp}`}
            accessible={false} variant="caption" weight="bold" tone="muted" constrained numberOfLines={1} className="absolute text-center"
            style={{ left: timeBoxes[index].left, top: timeTop + timeBoxes[index].top, width: timeWidth }}>
            {tick.label}
          </Text>)}
          {targetLabels.map((label, index) => <Text key={`target-${index}`} testID={`glucose-chart-target-${index}`}
            variant="caption" weight="bold" constrained numberOfLines={1} className="absolute"
            style={{ color: colors.textMuted, width: targetWidth, left: plotWidth + spacing.sm, top: plotTop + yFor(index === 0 ? target.high : target.low) - labelHeight / 2 }}>
            {label}
          </Text>)}
          {points.map((point, index) => <Pressable key={`point-${point.id}`} testID={`glucose-chart-point-${point.id}`}
            accessibilityRole="button"
            accessibilityLabel={point.readOnly ? t("glucose:chart.viewPointLabel", { value: valueLabels[index], unit: preferredUnit, time: window.timeLabels[index] }) : t("glucose:chart.editPointLabel", { value: valueLabels[index], unit: preferredUnit, time: window.timeLabels[index] })}
            onPress={(event) => openPoint(point, event)} className="absolute rounded-full"
            // NativeWind merges className into style; keep geometry in an object,
            // since merging a style callback can discard its position and size.
            style={{ ...pointTarget(point), width: touchSize, height: touchSize }}>
            {({ pressed }) => pressed ? <View className="absolute inset-0 rounded-full"
              style={{ pointerEvents: "none", borderWidth: StyleSheet.hairlineWidth, borderColor: point.color }} /> : null}
          </Pressable>)}
        </View>
      </View> : null}
    </View>
  );
}
