import { View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { shadows } from "../../../constants/tokens";

interface DashboardMetricTileProps {
  accentColor: string;
  caption: string;
  label: string;
  progress: number | null;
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
      className={`min-w-0 flex-1 rounded-md border p-md ${
        tone === "mock"
          ? "border-mock-border bg-mock-surface opacity-mock"
          : "border-border bg-surface"
      }`}
      style={cardShadow}
    >
      <Text variant="small" weight="extrabold" className="mb-sm">{label}</Text>
      <View className="min-h-xxl flex-row flex-wrap items-baseline gap-xs">
        <Text variant="page-title" weight="black">{value}</Text>
        {unit ? <Text variant="caption" weight="black">{unit}</Text> : null}
      </View>
      <Text variant="caption" weight="bold" tone="muted" className="mb-lg">{caption}</Text>
      {progress !== null ? <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.max(0, Math.min(1, progress)) * 100) }} className="mt-auto h-progress-track overflow-hidden rounded-xs bg-surface-muted">
        <View
          className="h-progress-track rounded-xs"
          style={{ backgroundColor: accentColor, width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%` }}
        />
      </View> : null}
    </View>
  );
}

const cardShadow = {
  boxShadow: shadows.card
};
