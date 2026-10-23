import { Children, useState } from "react";
import { View, type ViewProps } from "react-native";
import { breakpoints, spacing, type Breakpoint, type ContentWidth, type Spacing } from "../../constants/tokens";
import { useBreakpoint } from "../../hooks/useBreakpoint";

const widths = {
  form: "max-w-form", reading: "max-w-reading", dashboard: "max-w-dashboard",
  "dialog-sm": "max-w-dialog-sm", dialog: "max-w-dialog"
} satisfies Record<ContentWidth, string>;
export interface ContainerProps extends ViewProps { maxWidth?: ContentWidth | "none" }
export function Container({ maxWidth = "reading", className, ...props }: ContainerProps) {
  return <View {...props} className={`w-full min-w-0 self-center ${maxWidth === "none" ? "" : widths[maxWidth]} ${className ?? ""}`} />;
}
export function Section({ className, ...props }: ContainerProps) {
  return <Container {...props} className={`mb-section ${className ?? ""}`} />;
}
export interface StackProps extends ViewProps { gap?: Spacing; wrap?: boolean }
export function Stack({ gap = "md", wrap = false, className, style, ...props }: StackProps) {
  return <View {...props} className={`min-w-0 flex-col ${wrap ? "flex-wrap" : ""} ${className ?? ""}`}
    style={[{ gap: spacing[gap] }, style]} />;
}
export function Row({ gap = "md", wrap = false, className, style, ...props }: StackProps) {
  return <View {...props} className={`min-w-0 flex-row ${wrap ? "flex-wrap" : ""} ${className ?? ""}`}
    style={[{ gap: spacing[gap] }, style]} />;
}
type Columns = 1 | 2 | 3 | 4 | 5 | 6;
export type GridColumns = { base: Columns } & Partial<Record<Exclude<Breakpoint, "base">, Columns>>;
export interface GridProps extends Omit<ViewProps, "children"> {
  children: ViewProps["children"];
  cols?: GridColumns;
  gap?: Spacing;
}
/** Flex grid: window breakpoints select columns, parent width sizes cells. */
export function Grid({ children, cols = { base: 1 }, gap = "md", className, style, onLayout, ...props }: GridProps) {
  const { width: windowWidth } = useBreakpoint();
  const [parentWidth, setParentWidth] = useState(0);
  let columns = cols.base;
  for (const point of ["sm", "md", "lg", "xl"] as const) {
    const count = cols[point];
    if (windowWidth >= breakpoints[point] && count !== undefined) columns = count;
  }
  const gapSize = spacing[gap];
  // Native flex cannot express percentage-minus-gap. Measure the parent, not the screen.
  const cellWidth = Math.max(0, (parentWidth - gapSize * (columns - 1)) / columns);
  return <View {...props} className={`w-full min-w-0 ${className ?? ""}`} style={style} onLayout={onLayout}>
    <View className="w-full min-w-0 flex-row flex-wrap" style={{ gap: gapSize }} onLayout={(event) => {
      setParentWidth(event.nativeEvent.layout.width);
    }}>
    {Children.toArray(children).map((child, index) => <View
      key={typeof child === "object" && "key" in child ? child.key : index}
      className="min-w-0" style={{ width: cellWidth }}
    >{child}</View>)}
    </View>
  </View>;
}
