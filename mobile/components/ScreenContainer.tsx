import { createContext, useContext } from "react";
import type { Edge } from "react-native-safe-area-context";
import { Screen, type ScreenProps } from "./ui/Screen";

// In-flow navigation can claim its own safe-area edges for all of its screens.
export const ScreenSafeAreaEdgesContext = createContext<Edge[]>(["top", "right", "bottom", "left"]);

type ScreenContainerProps = Pick<ScreenProps, "children" | "scroll" | "maxWidth" | "edges" | "scrollViewRef" | "contentRef">;

export function ScreenContainer({
  children,
  scroll = true,
  maxWidth = "reading",
  edges,
  scrollViewRef,
  contentRef
}: ScreenContainerProps) {
  const inheritedEdges = useContext(ScreenSafeAreaEdgesContext);
  return <Screen scrollViewRef={scrollViewRef} contentRef={contentRef} scroll={scroll} maxWidth={maxWidth} edges={edges ?? inheritedEdges}>{children}</Screen>;
}
