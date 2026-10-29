import type { ReactNode, Ref } from "react";
import { ScrollView, View, type ScrollViewProps, type ViewInstance, type ScrollViewInstance } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { spacing, type ContentWidth } from "../../constants/tokens";
import { Container } from "./Layout";

export interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  scrollViewRef?: Ref<ScrollViewInstance>;
  contentRef?: Ref<ViewInstance>;
  maxWidth?: ContentWidth | "none";
  edges?: Edge[];
  /** Measured overlay/navigation clearance, excluding the safe area handled here. */
  bottomOffset?: number;
  scrollViewProps?: Omit<ScrollViewProps, "children" | "contentContainerStyle" | "contentContainerClassName">;
}
export function Screen({ children, scroll = true, maxWidth = "reading",
  edges = ["top", "right", "bottom", "left"], bottomOffset = 0, scrollViewProps, scrollViewRef, contentRef
}: ScreenProps) {
  const content = <Container maxWidth={maxWidth} className={scroll ? undefined : "flex-1"}>
    {contentRef ? <View ref={contentRef} collapsable={false}>{children}</View> : children}
  </Container>;
  // Clearance comes from navigation layout at runtime rather than a fixed screen height.
  const bottomStyle = { paddingBottom: spacing.section + bottomOffset };
  return <SafeAreaView edges={edges} className="flex-1 bg-background">
    {scroll ? <ScrollView ref={scrollViewRef} keyboardShouldPersistTaps="handled" {...scrollViewProps}
      contentContainerClassName="grow px-screen-x pt-lg md:px-xxl lg:px-3xl"
      contentContainerStyle={bottomStyle}>
      {content}
    </ScrollView> : <View className="flex-1 px-screen-x pt-lg md:px-xxl lg:px-3xl" style={bottomStyle}>
      {content}
    </View>}
  </SafeAreaView>;
}
