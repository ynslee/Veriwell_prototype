import { positionChartLabels } from "./chartLabels";

it("retains all clustered and coincident labels without overlap or horizontal clipping", () => {
  for (const plotWidth of [180, 320, 600, 1024]) {
    for (const direction of ["up", "down"] as const) {
      const boxes = positionChartLabels([
        { id: "start", x: 0, y: 0 }, { id: "first", x: 2, y: 0 },
        { id: "duplicate", x: 2, y: 0 }, { id: "middle", x: plotWidth / 2, y: 0 },
        { id: "end", x: plotWidth, y: 0 }
      ], 80, 34, plotWidth, 4, direction);
      expect(boxes).toHaveLength(5);
      for (const [index, box] of boxes.entries()) {
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.left + box.width).toBeLessThanOrEqual(plotWidth);
        for (const other of boxes.slice(index + 1)) {
          const overlaps = box.left < other.left + other.width && box.left + box.width > other.left &&
            box.top < other.top + other.height && box.top + box.height > other.top;
          expect(overlaps).toBe(false);
        }
      }
    }
  }
});

it("terminates and separates crowded labels with fractional native coordinates and text heights", () => {
  for (const direction of ["up", "down"] as const) {
    const boxes = positionChartLabels(Array.from({ length: 30 }, (_, index) => ({
      id: String(index), x: 170 + index / 100, y: 30.636363636363633
    })), 80.2, 22.1, 184.3, 4, direction);
    expect(boxes).toHaveLength(30);
    expect(new Set(boxes.map((box) => box.top)).size).toBe(30);
    const ordered = [...boxes].sort((a, b) => a.top - b.top);
    ordered.slice(1).forEach((box, index) => {
      expect(box.top).toBeGreaterThanOrEqual(ordered[index].top + ordered[index].height + 4);
    });
  }
});
