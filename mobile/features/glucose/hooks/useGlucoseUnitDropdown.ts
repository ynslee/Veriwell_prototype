import { useState } from "react";

import { glucoseUnits } from "../services/glucose";
import type { GlucoseUnit } from "../types";

export function useGlucoseUnitDropdown(value: GlucoseUnit, onChange: (unit: GlucoseUnit) => void) {
  const [open, setOpen] = useState(false);
  return {
    open,
    options: [value, ...glucoseUnits.filter((unit) => unit !== value)].map((unit) => ({ unit, selected: value === unit })),
    toggle: () => setOpen((current) => !current),
    select: (unit: GlucoseUnit) => { onChange(unit); setOpen(false); }
  };
}
