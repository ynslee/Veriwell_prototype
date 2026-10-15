import type { ReactNode } from "react";
import { Text, View } from "react-native";

interface SummaryMetricProps {
  label: string;
  value: string;
}

export function SummaryMetric({ label, value }: SummaryMetricProps) {
  return (
    <View className="min-h-[82px] flex-1 gap-sm rounded-md border border-border bg-surface-muted p-md">
      <Text className="text-[14px] font-extrabold text-text-muted">{label}</Text>
      <Text className="text-[15px] font-black text-text">{value}</Text>
    </View>
  );
}

interface SummaryInfoRowProps {
  icon: ReactNode;
  label: string;
  value: string;
}

export function SummaryInfoRow({ icon, label, value }: SummaryInfoRowProps) {
  return (
    <View className="mb-md flex-row items-start gap-sm">
      <View className="h-[28px] w-[28px] items-center justify-center">{icon}</View>
      <View className="flex-1">
        <Text className="mb-xs text-base font-black text-text">{label}</Text>
        <Text className="text-[14px] font-semibold leading-[20px] text-text">{value}</Text>
      </View>
    </View>
  );
}

export function StatusBadge({ label }: { label: string }) {
  return (
    <View className="rounded-pill bg-accent px-md py-sm">
      <Text className="text-[12px] font-black text-surface">{label}</Text>
    </View>
  );
}
