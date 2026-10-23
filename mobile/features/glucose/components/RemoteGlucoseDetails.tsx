import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";

export function RemoteGlucoseDetails({ measurementId }: { measurementId?: string }) {
  const { measurements, preferredUnit, historyLoading, historyError } = useGlucose();
  const { formatMeasurementValue, glucoseContextLabels } = useGlucoseView();
  const router = useGlucoseNavigation();
  const measurement = measurements.find(item => item.id === measurementId);
  return (
    <ScreenContainer>
      <Text className="mb-lg text-[27px] font-black text-text">Glucose reading</Text>
      {historyLoading ? <ActivityIndicator accessibilityLabel="Loading glucose reading" /> : null}
      {!measurement && !historyLoading ? (
        <Text className="mb-lg text-base text-text-muted">
          {historyError ?? "This reading is not in the loaded history. Open history to load it."}
        </Text>
      ) : null}
      {measurement ? (
        <View className="mb-lg gap-md rounded-md border border-border bg-surface p-lg">
          <Text className="text-[32px] font-black text-text">{formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}</Text>
          <Text className="text-base text-text">{glucoseContextLabels[measurement.context]}</Text>
          <Text className="text-base text-text">{new Date(measurement.measuredAt).toLocaleString()}</Text>
          {measurement.tags?.length ? <Text className="text-base text-text">Tags: {measurement.tags.join(", ")}</Text> : null}
          {measurement.note ? <Text className="text-base text-text">{measurement.note}</Text> : null}
          <Text className="text-sm text-text-muted">Source: {measurement.source === "manual" ? "Manual entry" : "Device"}</Text>
          {measurement.source === "device" ? <Text className="text-sm text-text-muted">Device-sourced readings are read-only.</Text> : null}
        </View>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel="Close glucose reading" onPress={() => router.back()} className="min-h-[44px] items-center justify-center">
        <Text className="font-bold text-primary">Back</Text>
      </Pressable>
    </ScreenContainer>
  );
}
