import { useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";
import Svg, { Circle, Line, Text as SvgText } from "react-native-svg";
import { CaretLeftIcon, CaretRightIcon } from "phosphor-react-native";
import { Text } from "../../../components/ui/Text";
import { colors, radii, sizing, spacing, typography } from "../../../constants/tokens";
import { AverageGlucoseHeader } from "./AverageGlucoseHeader";
import { useScatterPlot } from "../hooks/useScatterPlot";
import type { TrendsView } from "../hooks/useTrends";

export function GlucoseScatterPlot({ model }: { model: TrendsView }) {
  const { t } = useTranslation(["trends"]);
  return <View className="mb-lg rounded-md border border-border bg-surface p-lg">
    <Text accessibilityRole="header" variant="title" weight="bold" className="mb-lg">{t("trends:chart.title")}</Text>
    <AverageGlucoseHeader model={model} />
    {!model.bounds || !model.summary.count ? <>
      <Text variant="body-lg" tone="muted">{t("trends:chart.emptyMessage")}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t("trends:chart.broadenButton")} onPress={model.broadenRange} className="mt-md min-h-touch items-center justify-center rounded-md bg-surface-muted"><Text variant="body-lg" weight="bold" tone="primary" constrained>{t("trends:chart.broadenButton")}</Text></Pressable>
    </> : <ScatterContent model={model} bounds={model.bounds} />}
    <View className="mt-lg border-t border-border pt-lg">
      <Text accessibilityLabel={t("trends:chart.measurementLabel", { count: model.summary.count })} variant="small" weight="semibold">{t("trends:chart.measurementSummary", { count: model.summary.count })}</Text>
    </View>
  </View>;
}

function ScatterContent({ model, bounds }: { model: TrendsView; bounds: NonNullable<TrendsView["bounds"]> }) {
  const { t } = useTranslation(["trends"]);
  const { width, layout, onLayout, pointForPress, tooltipStyle, onTooltipLayout } = useScatterPlot(model.summary.points, bounds, model.selected?.id ?? null, model.unit);
  return <>
    <Text accessibilityRole="summary" variant="small" tone="muted" className="mb-md">{t("trends:chart.unitCaption", { unit: model.unit })}</Text>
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
          accessibilityLabel={point.contextLabel ? t("trends:chart.contextReadingLabel", { value: model.formatValue(point.value), date: point.dateTime, contextLabel: point.contextLabel }) : t("trends:chart.readingLabel", { value: model.formatValue(point.value), date: point.dateTime })}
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
    <Text variant="caption" tone="muted" className="text-center">{t("trends:chart.axisCaption")}</Text>
    <Text testID="trends-scale-caption" variant="caption" tone="muted" className="mt-sm">{t("trends:chart.scaleCaption", { minimum: model.formatNumber(layout.scale.minimum), maximum: model.formatNumber(layout.scale.maximum), unit: model.unit })}</Text>
    {model.scaleAdjusted ? <Text accessibilityLiveRegion="polite" variant="caption" tone="muted" className="mt-sm">{t("trends:chart.scaleNotice")}</Text> : null}
    <View className="mt-md flex-row items-center justify-between gap-sm">
      <Pressable accessibilityRole="button" accessibilityLabel={t("trends:chart.previousPointLabel")} onPress={model.previousPoint} className="min-h-touch-compact min-w-touch-compact items-center justify-center rounded-md bg-surface-muted"><CaretLeftIcon size={sizing["icon-sm"]} color={colors.primary} /></Pressable>
      <Text variant="small" tone="muted" className="min-w-0 shrink text-center">{model.selected ? t("trends:chart.positionLabel", { position: model.selectedIndex + 1, count: model.summary.count }) : t("trends:chart.browsePrompt")}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t("trends:chart.nextPointLabel")} onPress={model.nextPoint} className="min-h-touch-compact min-w-touch-compact items-center justify-center rounded-md bg-surface-muted"><CaretRightIcon size={sizing["icon-sm"]} color={colors.primary} /></Pressable>
    </View>
    <Text variant="caption" tone="muted" className="mt-sm">{t("trends:chart.overlapHint")}</Text>
  </>;
}

function ViewlessGrid({ x, right, y, label }: { x: number; right: number; y: number; label: string }) {
  return <>
    <Line x1={x} x2={right} y1={y} y2={y} stroke={colors.border} strokeDasharray="3 4" />
    <SvgText x={x - spacing.sm} y={y + spacing.xs} textAnchor="end" fill={colors.textMuted} fontSize={typography.caption.size}>{label}</SvgText>
  </>;
}
