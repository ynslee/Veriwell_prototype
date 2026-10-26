import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";

export function RemoteGlucoseDetails({ measurementId }: { measurementId?: string }) {
  const { measurements, preferredUnit, historyLoading, historyError } = useGlucose();
  const { formatDateTime, formatMeasurementValue, glucoseContextLabels } = useGlucoseView();
  const router = useGlucoseNavigation();
  const measurement = measurements.find(item => item.id === measurementId);
  return (
    <ScreenContainer maxWidth="form" edges={["right", "bottom", "left"]}>
      <Text variant="page-title" weight="black" className="mb-lg">Glucose reading</Text>
      {historyLoading ? <ActivityIndicator accessibilityLabel="Loading glucose reading" /> : null}
      {!measurement && !historyLoading ? (
        <Text variant="small" tone="muted" className="mb-lg">
          {historyError ?? "This reading is not in the loaded history. Open history to load it."}
        </Text>
      ) : null}
      {measurement ? (
        <View className="mb-lg gap-md rounded-md border border-border bg-surface p-lg">
          <Text variant="headline" constrained>{formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}</Text>
          <Text variant="small">{glucoseContextLabels[measurement.context]}</Text>
          <Text variant="small">{formatDateTime(measurement.measuredAt)}</Text>
          {measurement.tags?.length ? <Text variant="small">Tags: {measurement.tags.join(", ")}</Text> : null}
          {measurement.note ? <Text variant="small">{measurement.note}</Text> : null}
          <Text variant="caption" tone="muted">Source: {measurement.source === "manual" ? "Manual entry" : "Device"}</Text>
          {measurement.source === "device" ? <Text variant="caption" tone="muted">Device-sourced readings are read-only.</Text> : null}
        </View>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel="Close glucose reading" onPress={() => router.back()} className="min-h-touch-compact items-center justify-center">
        <Text variant="small" weight="bold" tone="primary" constrained>Back</Text>
      </Pressable>
    </ScreenContainer>
  );
}
