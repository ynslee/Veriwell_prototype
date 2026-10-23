import type { ReactNode, Ref } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { ContentWidth } from "../constants/tokens";
import { Container } from "./ui/Layout";

interface ScreenContainerProps {
  children: ReactNode;
  scroll?: boolean;
  scrollViewRef?: Ref<ScrollView>;
  contentRef?: Ref<View>;
  maxWidth?: ContentWidth | "none";
}

export function ScreenContainer({
  children,
  scroll = true,
  scrollViewRef,
  contentRef,
  maxWidth = "reading"
}: ScreenContainerProps) {
  if (!scroll) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <View className="flex-1 px-screen-x pt-lg md:px-xxl lg:px-3xl">
          <Container maxWidth={maxWidth} className="flex-1">{children}</Container>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        ref={scrollViewRef}
        // Preserve existing phone bottom clearance until navigation/safe-area migration is reviewed together.
        contentContainerClassName="grow px-screen-x pb-[118px] pt-lg md:px-xxl lg:px-3xl"
        keyboardShouldPersistTaps="handled"
      >
        <Container maxWidth={maxWidth}>
          {contentRef ? <View ref={contentRef} collapsable={false}>{children}</View> : children}
        </Container>
      </ScrollView>
    </SafeAreaView>
  );
}
