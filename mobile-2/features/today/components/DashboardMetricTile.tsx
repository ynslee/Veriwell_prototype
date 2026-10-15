import { Text, View } from "react-native";

import { colors } from "../../../constants/theme";

interface DashboardMetricTileProps {
  accentColor: string;
  caption: string;
  label: string;
  progress: number;
  tone?: "mock";
  unit?: string;
  value: string;
}

export function DashboardMetricTile({
  accentColor,
  caption,
  label,
  progress,
  tone,
  unit,
  value
}: DashboardMetricTileProps) {
  return (
    <View
      className={`min-h-[112px] flex-1 rounded-md border p-md ${
        tone === "mock"
          ? "border-mock-border bg-mock-surface opacity-[0.72]"
          : "border-border bg-surface"
      }`}
      style={cardShadow}
    >
      <Text className="mb-sm text-[14px] font-extrabold text-text">{label}</Text>
      <View className="min-h-[32px] flex-row items-baseline gap-xs">
        <Text className="text-[27px] font-black text-text">{value}</Text>
        {unit ? <Text className="text-[13px] font-black text-text">{unit}</Text> : null}
      </View>
      <Text className="mb-lg text-[12px] font-bold text-text-muted">{caption}</Text>
      <View className="h-[6px] overflow-hidden rounded-[4px] bg-surface-muted">
        <View
          className="h-[6px] rounded-[4px]"
          style={{ backgroundColor: accentColor, width: `${Math.round(progress * 100)}%` }}
        />
      </View>
    </View>
  );
}

const cardShadow = {
  elevation: 3,
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.07,
  shadowRadius: 16
};
