import { Platform, Pressable, View } from "react-native";
import Svg, { Circle, Line, Text as SvgText } from "react-native-svg";
import { CaretLeftIcon, CaretRightIcon } from "phosphor-react-native";
import { Text } from "../../../components/ui/Text";
import { colors, radii, sizing, spacing, typography } from "../../../constants/tokens";
import { AverageGlucoseHeader } from "./AverageGlucoseHeader";
import { useScatterPlot } from "../hooks/useScatterPlot";
import type { TrendsView } from "../hooks/useTrends";

export function GlucoseScatterPlot({ model }: { model: TrendsView }) {
  return <View className="mb-lg rounded-md border border-border bg-surface p-lg">
    <Text accessibilityRole="header" variant="title" weight="bold" className="mb-lg">Blood Glucose Trends</Text>
    <AverageGlucoseHeader model={model} />
    {!model.bounds || !model.summary.count ? <>
      <Text variant="body-lg" tone="muted">No glucose measurements recorded for this period.</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Show last 90 days" onPress={model.broadenRange} className="mt-md min-h-touch items-center justify-center rounded-md bg-surface-muted"><Text variant="body-lg" weight="bold" tone="primary" constrained>Show last 90 days</Text></Pressable>
    </> : <ScatterContent model={model} bounds={model.bounds} />}
    <View className="mt-lg border-t border-border pt-lg">
      <Text accessibilityLabel={`Measurements: ${model.summary.count}`} variant="small" weight="semibold">{model.summary.count} {model.summary.count === 1 ? "measurement" : "measurements"} in this period</Text>
    </View>
  </View>;
}

function ScatterContent({ model, bounds }: { model: TrendsView; bounds: NonNullable<TrendsView["bounds"]> }) {
  const { width, layout, onLayout, pointForPress, tooltipStyle, onTooltipLayout } = useScatterPlot(model.summary.points, bounds, model.selected?.id ?? null, model.unit);
  return <>
    <Text accessibilityRole="summary" variant="small" tone="muted" className="mb-md">Blood Glucose Trends · {model.unit}</Text>
    <View testID="scatter-viewport" onLayout={onLayout} className="w-full min-w-0" style={{ position: "relative", height: layout.height }}>
      <Pressable testID="scatter-background" accessible={false} onPress={model.clearSelection} className="absolute inset-0" />
      {width > 0 ? <>
        <View style={{ pointerEvents: "none" }}>
          <Svg accessible={Platform.OS === "web" ? undefined : false} aria-hidden={Platform.OS === "web" ? true : undefined} width={width} height={layout.height} viewBox={`0 0 ${width} ${layout.height}`} testID="glucose-scatter-plot">
            {layout.yTicks.map((tick, index) => <ViewlessGrid key={index} x={layout.left} right={layout.right} y={tick.y} label={model.formatValue(tick.value).replace(` ${model.unit}`, "")} />)}
            <Line x1={layout.left} x2={layout.right} y1={layout.bottom} y2={layout.bottom} stroke={colors.border} />
            {layout.xTicks.map((tick, index) => <SvgText key={index} x={tick.x} y={layout.bottom + spacing.xl} textAnchor={index === 0 ? "start" : index === layout.xTicks.length - 1 ? "end" : "middle"} fill={colors.textMuted} fontSize={typography.caption.size}>{tick.label}</SvgText>)}
            {/* Preserve the original SVG marker geometry: 5/7-unit radii and 2-unit outlines. */}
            {layout.points.map((point) => <Circle key={point.id} cx={point.x} cy={point.y} r={model.selected?.id === point.id ? 7 : 5} fill={colors.primary} stroke={colors.surface} strokeWidth={2} testID={`scatter-dot-${point.id}`} />)}
          </Svg>
        </View>
        {layout.points.map((point) => <Pressable
          key={`hit-${point.id}`}
          testID={`scatter-hit-${point.id}`}
          accessibilityRole="button"
          accessibilityLabel={`Reading ${model.formatValue(point.value)}, ${point.dateTime}${point.contextLabel ? `, ${point.contextLabel}` : ""}`}
          accessibilityState={{ selected: model.selected?.id === point.id }}
          onPress={(event) => { event?.stopPropagation?.(); model.selectPoint(pointForPress(point.id, event)); }}
          style={{ position: "absolute", width: sizing["touch-compact"], height: sizing["touch-compact"], borderRadius: radii.pill, left: point.x - sizing["touch-compact"] / 2, top: point.y - sizing["touch-compact"] / 2, zIndex: 1 }}
        />)}
        {model.selected && tooltipStyle ? <View testID="scatter-tooltip" onLayout={onTooltipLayout} accessibilityLiveRegion="polite" className="rounded-md border border-border bg-surface p-md" style={{ pointerEvents: "none", position: "absolute", zIndex: 2, ...tooltipStyle }}>
          <Text variant="title" weight="bold">{model.formatValue(model.selected.value)}</Text>
          <Text variant="small" tone="muted" className="mt-xs">{model.selected.dateTime}</Text>
          {model.selected.contextLabel ? <Text variant="small" tone="muted" className="mt-xs">{model.selected.contextLabel}</Text> : null}
        </View> : null}
      </> : null}
    </View>
    <Text variant="caption" tone="muted" className="text-center">Measurement date and time</Text>
    <Text testID="trends-scale-caption" variant="caption" tone="muted" className="mt-sm">Glucose scale: {model.formatNumber(layout.scale.minimum)}–{model.formatNumber(layout.scale.maximum)} {model.unit}</Text>
    {model.scaleAdjusted ? <Text accessibilityLiveRegion="polite" variant="caption" tone="muted" className="mt-sm">Chart scale adjusted to fit readings</Text> : null}
    <View className="mt-md flex-row items-center justify-between gap-sm">
      <Pressable accessibilityRole="button" accessibilityLabel="Previous glucose point" onPress={model.previousPoint} className="min-h-touch-compact min-w-touch-compact items-center justify-center rounded-md bg-surface-muted"><CaretLeftIcon size={sizing["icon-sm"]} color={colors.primary} /></Pressable>
      <Text variant="small" tone="muted" className="min-w-0 shrink text-center">{model.selected ? `Reading ${model.selectedIndex + 1} of ${model.summary.count}` : "Browse all readings"}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Next glucose point" onPress={model.nextPoint} className="min-h-touch-compact min-w-touch-compact items-center justify-center rounded-md bg-surface-muted"><CaretRightIcon size={sizing["icon-sm"]} color={colors.primary} /></Pressable>
    </View>
    <Text variant="caption" tone="muted" className="mt-sm">Use the arrows to select readings that overlap.</Text>
  </>;
}

function ViewlessGrid({ x, right, y, label }: { x: number; right: number; y: number; label: string }) {
  return <>
    <Line x1={x} x2={right} y1={y} y2={y} stroke={colors.border} strokeDasharray="3 4" />
    <SvgText x={x - spacing.sm} y={y + spacing.xs} textAnchor="end" fill={colors.textMuted} fontSize={typography.caption.size}>{label}</SvgText>
  </>;
}
