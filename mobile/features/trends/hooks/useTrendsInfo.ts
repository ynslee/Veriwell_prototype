import { useState } from "react";

export function useTrendsInfo() {
  const [open, setOpen] = useState(false);
  return { open, toggle: () => setOpen((previous) => !previous), close: () => setOpen(false) };
}
