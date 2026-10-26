export interface ChartLabelAnchor { id: string; x: number; y: number }
export interface ChartLabelBox { id: string; left: number; top: number; width: number; height: number }

/** Keep every annotation in bounds horizontally; stack colliding labels vertically. */
export function positionChartLabels(
  anchors: ChartLabelAnchor[], width: number, height: number, plotWidth: number,
  gap: number, direction: "up" | "down"
): ChartLabelBox[] {
  const placed: ChartLabelBox[] = [];
  for (const anchor of anchors) {
    // Whole-pixel vertical bounds keep touching rows separated despite floating-point rounding.
    const box = { id: anchor.id, left: Math.max(0, Math.min(anchor.x - width / 2, plotWidth - width)), top: Math.floor(anchor.y), width, height: Math.ceil(height) };
    let collision: ChartLabelBox | undefined;
    while ((collision = placed.find((other) =>
      box.left < other.left + other.width + gap && box.left + box.width + gap > other.left &&
      box.top < other.top + other.height + gap && box.top + box.height + gap > other.top
    ))) {
      box.top = direction === "up" ? Math.floor(collision.top - box.height - gap) : Math.ceil(collision.top + collision.height + gap);
    }
    placed.push(box);
  }
  return placed;
}
