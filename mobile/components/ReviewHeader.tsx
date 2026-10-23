import { Pressable, Text, View } from "react-native";

export function ReviewHeader({ active, onSelect }: { active: "History" | "Trends"; onSelect: (tab: "History" | "Trends") => void }) {
  return <>
    <View className="mb-lg"><Text className="text-[27px] font-black text-text">Review</Text></View>
    <View className="mb-lg -mx-xl flex-row justify-between border-b border-border px-xl">
      {(["History", "Trends"] as const).map((tab) => <Pressable key={tab} accessibilityRole="tab" accessibilityLabel={`Review ${tab}`} accessibilityState={{ selected: active === tab }} onPress={() => onSelect(tab)} className={`min-h-[48px] flex-1 justify-center pb-md ${active === tab ? "border-b-[3px] border-primary" : ""}`}>
        <Text className={`text-center text-[15px] font-extrabold ${active === tab ? "text-primary" : "text-text-muted"}`}>{tab}</Text>
      </Pressable>)}
      <View accessibilityRole="tab" accessibilityLabel="Review Reports" accessibilityState={{ disabled: true }} className="min-h-[48px] flex-1 justify-center pb-md opacity-[0.52]"><Text className="text-center text-[15px] font-extrabold text-text-muted">Reports</Text></View>
    </View>
  </>;
}
