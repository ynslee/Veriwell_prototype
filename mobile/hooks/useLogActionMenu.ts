import { useState } from "react";
import { router } from "expo-router";

/** Owns the chooser state and navigation; the tab route only composes its UI. */
export function useLogActionMenu() {
  const [visible, setVisible] = useState(false);
  return {
    visible,
    onTabPress: (event: { preventDefault: () => void }) => {
      event.preventDefault();
      setVisible(true);
    },
    onClose: () => setVisible(false),
    onSelect: (kind: "glucose" | "meal" | "medication") => {
      setVisible(false);
      if (kind === "glucose") router.push("/glucose/add");
      else if (kind === "meal") router.push("/meals/add");
      else router.push("/medications");
    }
  };
}
