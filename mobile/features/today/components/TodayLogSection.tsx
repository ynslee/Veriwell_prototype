import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { Pressable, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";

import { useGlucose } from "../../glucose/hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../../glucose/hooks/useGlucoseView";
import type { GlucoseMeasurement } from "../../glucose/types";
import AppIcon from "../../../components/icons/AppIcon";
import { Text } from "../../../components/ui/Text";
import { colors, shadows, sizing } from "../../../constants/tokens";

interface TodayLogSectionProps {
  measurements: GlucoseMeasurement[];
  onOpenHistory: () => void;
}

export function TodayLogSection({ measurements, onOpenHistory }: TodayLogSectionProps) {
  return (
    <>
      <View className="mt-md mb-md flex-row flex-wrap items-baseline justify-between gap-sm">
        <Text variant="section-title" weight="black" className="max-w-full shrink">Today log</Text>
        <Pressable
          accessibilityLabel="See all glucose history"
          accessibilityRole="button"
          onPress={onOpenHistory}
          className="min-h-touch-compact max-w-full justify-center py-sm"
        >
          <Text variant="body-lg" weight="black" tone="primary" constrained>See all</Text>
        </Pressable>
      </View>

      <View className="overflow-hidden rounded-md border border-border bg-surface" style={cardShadow}>
        <MealLogRow onOpenHistory={onOpenHistory} />
        {measurements.slice(0, 2).map((measurement) => (
          <LogRow
            key={measurement.id}
            measurement={measurement}
          />
        ))}
      </View>
    </>
  );
}

function LogRow({
  measurement
}: {
  measurement: GlucoseMeasurement;
}) {
  const { preferredUnit } = useGlucose();
  const router = useGlucoseNavigation();
  const { formatMeasurementValue, formatTime, glucoseContextLabels } = useGlucoseView();
  return (
    <Pressable
      accessibilityLabel={`Glucose measurement ${formatMeasurementValue(
        measurement, preferredUnit
      )} ${preferredUnit}`}
      accessibilityRole="button"
      onPress={() => router.push({ pathname: "/glucose/[id]", params: { id: measurement.id } })}
      className="min-h-touch flex-row flex-wrap items-center gap-md border-b border-border px-lg py-md"
    >
      <View className="size-button shrink-0 items-center justify-center rounded-md bg-surface-muted">
        <AppIcon name="glucose" size={sizing["icon-md"]} color={colors.danger} />
      </View>
      <View className="min-w-0 flex-1 basis-1/2 gap-xs">
        <Text variant="body-lg" weight="black" constrained>
          {formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}
        </Text>
        <Text variant="small" weight="semibold" tone="muted">
          {formatTime(measurement.measuredAt)} - {glucoseContextLabels[measurement.context]}
        </Text>
      </View>
      <CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} />
    </Pressable>
  );
}

function MealLogRow({ onOpenHistory }: { onOpenHistory: () => void }) {
  const { formatClockTime } = useTimePreferences();
  const time = formatClockTime("07:15");
  return (
    <Pressable
      accessibilityLabel={`Breakfast, ${time}, 45 grams carbs`}
      accessibilityRole="button"
      onPress={onOpenHistory}
      className="min-h-touch flex-row flex-wrap items-center gap-md border-b border-mock-border bg-mock-surface px-lg py-md opacity-mock"
    >
      <View className="size-button shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-muted">
        <AppIcon name="meal" size={sizing["icon-lg"]} color={colors.accent} />
      </View>
      <View className="min-w-0 flex-1 basis-1/2 gap-xs">
        <Text variant="body-lg" weight="black">Breakfast</Text>
        <Text variant="small" weight="semibold" tone="muted">{time} - 45g carbs</Text>
      </View>
      <CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} />
    </Pressable>
  );
}

const cardShadow = {
  boxShadow: shadows.card
};
