import { Pressable, Text, View } from "react-native";
import Svg, { Circle, Line, Text as SvgText } from "react-native-svg";
import { CaretLeftIcon, CaretRightIcon } from "phosphor-react-native";
import { colors } from "../../../constants/theme";
import { AverageGlucoseHeader } from "./AverageGlucoseHeader";
import { useScatterPlot } from "../hooks/useScatterPlot";
import type { TrendsView } from "../hooks/useTrends";

export function GlucoseScatterPlot({ model }: { model: TrendsView }) {
  return <View className="mb-lg rounded-md border border-border bg-surface p-lg">
    <Text accessibilityRole="header" className="mb-lg text-[20px] font-bold text-text">Blood Glucose Trends</Text>
    <AverageGlucoseHeader model={model} />
    {!model.bounds || !model.summary.count ? <>
      <Text className="text-base text-text-muted">No glucose measurements recorded for this period.</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Show last 90 days" onPress={model.broadenRange} className="mt-md min-h-[48px] items-center justify-center rounded-md bg-surface-muted"><Text className="font-bold text-primary">Show last 90 days</Text></Pressable>
    </> : <ScatterContent model={model} bounds={model.bounds} />}
    <View className="mt-lg border-t border-border pt-lg">
      <Text accessibilityLabel={`Measurements: ${model.summary.count}`} className="text-sm font-medium text-text">{model.summary.count} {model.summary.count === 1 ? "measurement" : "measurements"} in this period</Text>
    </View>
  </View>;
}

function ScatterContent({ model, bounds }: { model: TrendsView; bounds: NonNullable<TrendsView["bounds"]> }) {
  const { width, layout, onLayout, pointForPress, tooltipStyle } = useScatterPlot(model.summary.points, bounds, model.selected?.id ?? null);
  return <>
    <Text accessibilityRole="summary" className="mb-md text-sm text-text-muted">Blood Glucose Trends · {model.unit}</Text>
    <View onLayout={onLayout} className="w-full" style={{ position: "relative", height: layout.height }}>
      <View style={{ pointerEvents: "none" }}>
      <Svg width={width} height={layout.height} viewBox={`0 0 ${width} ${layout.height}`} testID="glucose-scatter-plot">
        {layout.yTicks.map((tick, index) => <ViewlessGrid key={index} x={layout.left} right={layout.right} y={tick.y} label={model.formatValue(tick.value).replace(` ${model.unit}`, "")} />)}
        <Line x1={layout.left} x2={layout.right} y1={layout.bottom} y2={layout.bottom} stroke={colors.border} />
        {layout.xTicks.map((tick, index) => <SvgText key={index} x={tick.x} y={layout.bottom + 26} textAnchor={index === 0 ? "start" : index === layout.xTicks.length - 1 ? "end" : "middle"} fill={colors.textMuted} fontSize={12}>{tick.label}</SvgText>)}
        {layout.points.map((point) => <Circle key={point.id} cx={point.x} cy={point.y} r={model.selected?.id === point.id ? 7 : 5} fill={colors.primary} stroke={colors.surface} strokeWidth={2} testID={`scatter-dot-${point.id}`} />)}
      </Svg>
      </View>
      {layout.points.map((point) => <Pressable
        key={`hit-${point.id}`}
        testID={`scatter-hit-${point.id}`}
        accessibilityRole="button"
        accessibilityLabel={`Reading ${model.formatValue(point.value)}, ${point.dateTime}${point.contextLabel ? `, ${point.contextLabel}` : ""}`}
        accessibilityState={{ selected: model.selected?.id === point.id }}
        onPress={(event) => model.selectPoint(pointForPress(point.id, event))}
        style={{ position: "absolute", width: 44, height: 44, borderRadius: 22, left: point.x - 22, top: point.y - 22, zIndex: 1 }}
      />)}
      {model.selected && tooltipStyle ? <View testID="scatter-tooltip" accessibilityLiveRegion="polite" className="rounded-md border border-border bg-surface p-md" style={{ pointerEvents: "none", position: "absolute", zIndex: 2, ...tooltipStyle }}>
        <Text className="text-[20px] font-bold text-text">{model.formatValue(model.selected.value)}</Text>
        <Text className="mt-xs text-sm text-text-muted">{model.selected.dateTime}</Text>
        {model.selected.contextLabel ? <Text className="mt-xs text-sm text-text-muted">{model.selected.contextLabel}</Text> : null}
      </View> : null}
    </View>
    <Text className="text-center text-xs text-text-muted">Measurement date and time</Text>
    <View className="mt-md flex-row items-center justify-between gap-sm">
      <Pressable accessibilityRole="button" accessibilityLabel="Previous glucose point" onPress={model.previousPoint} className="min-h-[44px] min-w-[44px] items-center justify-center rounded-md bg-surface-muted"><CaretLeftIcon size={20} color={colors.primary} /></Pressable>
      <Text className="shrink text-center text-sm text-text-muted">{model.selected ? `Reading ${model.selectedIndex + 1} of ${model.summary.count}` : "Browse all readings"}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Next glucose point" onPress={model.nextPoint} className="min-h-[44px] min-w-[44px] items-center justify-center rounded-md bg-surface-muted"><CaretRightIcon size={20} color={colors.primary} /></Pressable>
    </View>
    <Text className="mt-sm text-xs text-text-muted">Use the arrows to select readings that overlap.</Text>
  </>;
}

function ViewlessGrid({ x, right, y, label }: { x: number; right: number; y: number; label: string }) {
  return <>
    <Line x1={x} x2={right} y1={y} y2={y} stroke={colors.border} strokeDasharray="3 4" />
    <SvgText x={x - 8} y={y + 4} textAnchor="end" fill={colors.textMuted} fontSize={11}>{label}</SvgText>
  </>;
}
