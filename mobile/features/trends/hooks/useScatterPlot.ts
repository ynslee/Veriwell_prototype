import { sizing } from "../../../constants/tokens";
import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { useMemo, useState } from "react";
import type { GestureResponderEvent, LayoutChangeEvent } from "react-native";
import type { TrendPoint, TrendsBounds, TrendsUnit } from "../types";
import { findScatterPointAt, getScatterLayout, getScatterTooltipPosition } from "../services/trends";

export function useScatterPlot(points: TrendPoint[], bounds: TrendsBounds, selectedId: string | null = null, unit: TrendsUnit = "mg/dL") {
  const { timeFormat, language } = useTimePreferences();
  const [width, setWidth] = useState(0);
  const [tooltipHeight, setTooltipHeight] = useState(0);
  const layout = useMemo(() => getScatterLayout(points, bounds, width, unit, timeFormat, language), [points, bounds, width, unit, timeFormat, language]);
  const selected = layout.points.find((point) => point.id === selectedId);
  return {
    width,
    layout,
    tooltipStyle: selected ? getScatterTooltipPosition(selected, width, layout.height, tooltipHeight) : null,
    onTooltipLayout: (event: LayoutChangeEvent) => setTooltipHeight(Math.ceil(event.nativeEvent.layout.height)),
    pointForPress: (id: string, event?: GestureResponderEvent) => {
      const point = layout.points.find((entry) => entry.id === id);
      const location = event?.nativeEvent;
      if (!point || !location || !Number.isFinite(location.locationX) || !Number.isFinite(location.locationY)) return id;
      return findScatterPointAt(layout.points, point.x - sizing["touch-compact"] / 2 + location.locationX, point.y - sizing["touch-compact"] / 2 + location.locationY, selectedId, id);
    },
    onLayout: (event: LayoutChangeEvent) => setWidth(Math.max(0, event.nativeEvent.layout.width))
  };
}
