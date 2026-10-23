import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "../../../components/ui/Text";

interface SummaryMetricProps {
  label: string;
  value: string;
}

export function SummaryMetric({ label, value }: SummaryMetricProps) {
  return (
    <View className="min-w-0 flex-1 basis-1/3 gap-sm rounded-md border border-border bg-surface-muted p-md">
      <Text variant="small" weight="extrabold" tone="muted">{label}</Text>
      <Text variant="body" weight="black">{value}</Text>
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
      <View className="size-icon-lg shrink-0 items-center justify-center">{icon}</View>
      <View className="min-w-0 flex-1">
        <Text variant="small" weight="black" className="mb-xs">{label}</Text>
        <Text variant="small" weight="semibold">{value}</Text>
      </View>
    </View>
  );
}

export function StatusBadge({ label }: { label: string }) {
  return (
    <View className="max-w-full rounded-full bg-accent px-md py-sm">
      <Text variant="caption" weight="black" tone="inverse" constrained>{label}</Text>
    </View>
  );
}
