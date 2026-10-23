import { useWindowDimensions } from "react-native";
import { breakpointForWidth, breakpoints, type Breakpoint } from "../constants/tokens";

/** Window space, never a hardware classification. Updates on every resize. */
export function useBreakpoint() {
  const { width, height, fontScale } = useWindowDimensions();
  const isAtLeast = (breakpoint: Breakpoint) => breakpoint === "base" || width >= breakpoints[breakpoint];
  return {
    breakpoint: breakpointForWidth(width), width, height, fontScale, isAtLeast,
    isCompact: width < breakpoints.md,
    isMedium: width >= breakpoints.md && width < breakpoints.lg,
    isExpanded: width >= breakpoints.lg,
    /** Compatibility shorthand: means a window at least 600dp wide. */
    isTablet: width >= breakpoints.md
  };
}
