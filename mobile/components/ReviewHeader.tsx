import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { Text } from "./ui/Text";

export function ReviewHeader({ active, onSelect }: { active: "History" | "Trends"; onSelect: (tab: "History" | "Trends") => void }) {
  const { t } = useTranslation(["common", "navigation"]);
  return <>
    <View className="mb-lg"><Text variant="page-title" weight="black">{t("navigation:screens.reviewTab")}</Text></View>
    <View className="mb-lg -mx-screen-x flex-row justify-between border-b border-border px-screen-x md:-mx-xxl md:px-xxl lg:-mx-3xl lg:px-3xl">
      {(["History", "Trends"] as const).map((tab) => <Pressable key={tab} accessibilityRole="tab" accessibilityLabel={tab === "History" ? t("navigation:screens.historyLabel") : t("navigation:screens.trendsLabel")} accessibilityState={{ selected: active === tab }} onPress={() => onSelect(tab)} className={`min-h-touch flex-1 justify-center pb-md ${active === tab ? "border-b-tab-indicator border-primary" : ""}`}>
        <Text variant="body" weight="extrabold" tone={active === tab ? "primary" : "muted"} constrained className="text-center">{tab === "History" ? t("navigation:screens.historyTab") : t("navigation:screens.trendsTab")}</Text>
      </Pressable>)}
      <View accessibilityRole="tab" accessibilityLabel={t("navigation:screens.reportsLabel")} accessibilityState={{ disabled: true }} className="min-h-touch flex-1 justify-center pb-md opacity-placeholder"><Text variant="body" weight="extrabold" tone="muted" constrained className="text-center">{t("navigation:screens.reportsTab")}</Text></View>
    </View>
  </>;
}
