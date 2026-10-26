import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { useMemo, useState } from "react";
import type { GestureResponderEvent, LayoutChangeEvent } from "react-native";
import type { TrendPoint, TrendsBounds } from "../types";
import { findScatterPointAt, getScatterLayout, getScatterTooltipPosition } from "../services/trends";

export function useScatterPlot(points: TrendPoint[], bounds: TrendsBounds, selectedId: string | null = null) {
  const { timeFormat } = useTimePreferences();
  const [width, setWidth] = useState(300);
  const layout = useMemo(() => getScatterLayout(points, bounds, width, timeFormat), [points, bounds, width, timeFormat]);
  const selected = layout.points.find((point) => point.id === selectedId);
  return {
    width,
    layout,
    tooltipStyle: selected ? getScatterTooltipPosition(selected, width, layout.height) : null,
    pointForPress: (id: string, event?: GestureResponderEvent) => {
      const point = layout.points.find((entry) => entry.id === id);
      const location = event?.nativeEvent;
      if (!point || !location || !Number.isFinite(location.locationX) || !Number.isFinite(location.locationY)) return id;
      return findScatterPointAt(layout.points, point.x - 22 + location.locationX, point.y - 22 + location.locationY, selectedId, id);
    },
    onLayout: (event: LayoutChangeEvent) => setWidth(Math.max(100, event.nativeEvent.layout.width))
  };
}
