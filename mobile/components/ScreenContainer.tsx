import type { ReactNode, Ref } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface ScreenContainerProps {
  children: ReactNode;
  scroll?: boolean;
  scrollViewRef?: Ref<ScrollView>;
  contentRef?: Ref<View>;
}

export function ScreenContainer({
  children,
  scroll = true,
  scrollViewRef,
  contentRef
}: ScreenContainerProps) {
  if (!scroll) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <View className="flex-1 px-xl pt-lg">{children}</View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        ref={scrollViewRef}
        contentContainerClassName="grow px-xl pb-[118px] pt-lg"
        keyboardShouldPersistTaps="handled"
      >
        {contentRef ? <View ref={contentRef} collapsable={false}>{children}</View> : children}
      </ScrollView>
    </SafeAreaView>
  );
}
