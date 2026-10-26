import { Pressable, View } from "react-native";
import { Text } from "./ui/Text";

export function ReviewHeader({ active, onSelect }: { active: "History" | "Trends"; onSelect: (tab: "History" | "Trends") => void }) {
  return <>
    <View className="mb-lg"><Text variant="page-title" weight="black">Review</Text></View>
    <View className="mb-lg -mx-screen-x flex-row justify-between border-b border-border px-screen-x md:-mx-xxl md:px-xxl lg:-mx-3xl lg:px-3xl">
      {(["History", "Trends"] as const).map((tab) => <Pressable key={tab} accessibilityRole="tab" accessibilityLabel={`Review ${tab}`} accessibilityState={{ selected: active === tab }} onPress={() => onSelect(tab)} className={`min-h-touch flex-1 justify-center pb-md ${active === tab ? "border-b-tab-indicator border-primary" : ""}`}>
        <Text variant="body" weight="extrabold" tone={active === tab ? "primary" : "muted"} constrained className="text-center">{tab}</Text>
      </Pressable>)}
      <View accessibilityRole="tab" accessibilityLabel="Review Reports" accessibilityState={{ disabled: true }} className="min-h-touch flex-1 justify-center pb-md opacity-placeholder"><Text variant="body" weight="extrabold" tone="muted" constrained className="text-center">Reports</Text></View>
    </View>
  </>;
}
