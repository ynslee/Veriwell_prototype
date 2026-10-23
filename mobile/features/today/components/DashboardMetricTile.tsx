import { View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { shadows } from "../../../constants/tokens";

// eslint-disable-next-line design-system/no-numeric-sizes -- Preserve the existing 6dp progress stroke pending approval of a progress-track sizing token.
const progressTrackStyle = { height: 6 };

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
      <View className="mt-auto overflow-hidden rounded-xs bg-surface-muted" style={progressTrackStyle}>
        <View
          className="rounded-xs"
          style={[progressTrackStyle, { backgroundColor: accentColor, width: `${Math.round(progress * 100)}%` }]}
        />
      </View>
    </View>
  );
}

const cardShadow = {
  boxShadow: shadows.card
};
