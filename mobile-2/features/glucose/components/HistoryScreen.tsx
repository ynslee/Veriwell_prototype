import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Href } from "expo-router";

import { EmptyState } from "../../../components/EmptyState";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";
import type { GlucoseMeasurement } from "../types";

const filterLabels = ["All", "Glucose", "Meals", "Meds", "Activity"];

export function HistoryScreen() {
  const { measurements } = useGlucose();
  const router = useGlucoseNavigation();
  const { formatDayLabel } = useGlucoseView();
  const groupedMeasurements = measurements.reduce<Record<string, GlucoseMeasurement[]>>(
    (groups, measurement) => {
      const label = formatDayLabel(measurement.measuredAt);

      return {
        ...groups,
        [label]: [...(groups[label] ?? []), measurement]
      };
    },
    {}
  );

  return (
    <ScreenContainer>
      <View className="mb-lg">
        <Text className="text-[27px] font-black text-text">Review</Text>
      </View>

      <View className="mb-lg -mx-xl flex-row justify-between border-b border-border px-xl">
        <Text className="flex-1 border-b-[3px] border-primary pb-md text-center text-[15px] font-extrabold text-primary">History</Text>
        <Text className="flex-1 pb-md text-center text-[15px] font-extrabold text-text-muted opacity-[0.52]">Trends</Text>
        <Text className="flex-1 pb-md text-center text-[15px] font-extrabold text-text-muted opacity-[0.52]">Reports</Text>
      </View>

      <View className="mb-md items-start">
        <View className="min-h-[38px] flex-row items-center gap-sm rounded-pill border border-border bg-surface px-md opacity-[0.52]">
          <View className="relative h-[17px] w-[17px] rounded-[3px] border-[1.5px] border-text-muted">
            <View className="absolute left-[2px] right-[2px] top-[5px] h-[1.5px] bg-text-muted" />
          </View>
          <Text className="text-[15px] font-extrabold text-text">Today</Text>
          <Text className="text-[14px] font-black text-text-muted">v</Text>
        </View>
      </View>

      <View className="mb-xl flex-row flex-wrap gap-sm">
        {filterLabels.map((label, index) => (
          <View
            key={label}
            className={`min-h-[36px] justify-center rounded-pill border px-lg ${index === 0 ? "border-primary bg-primary" : "border-border bg-surface"} ${index > 0 ? "opacity-[0.52]" : ""}`}
          >
            <Text
              className={`text-[14px] font-extrabold ${index === 0 ? "text-surface" : "text-text-muted"}`}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>

      {measurements.length === 0 ? (
        <SectionCard title="Blood glucose">
          <EmptyState title="No measurements yet." />
        </SectionCard>
      ) : (
        <View className="overflow-hidden rounded-md border border-border bg-surface" style={{ borderWidth: StyleSheet.hairlineWidth }}>
          {Object.entries(groupedMeasurements).map(([dayLabel, dayMeasurements]) => (
            <View key={dayLabel}>
              <Text className="px-lg pt-lg text-[15px] font-extrabold text-text-muted">{dayLabel}</Text>
              {dayMeasurements.map((measurement, index) => (
                <TimelineRow
                  key={measurement.id}
                  measurement={measurement}
                  showLine={index < dayMeasurements.length - 1}
                  onPress={() => router.push({
                    pathname: "/glucose/[id]",
                    params: { id: measurement.id }
                  } as unknown as Href)}
                />
              ))}
            </View>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

function TimelineRow({
  measurement,
  onPress,
  showLine
}: {
  measurement: GlucoseMeasurement;
  onPress: () => void;
  showLine: boolean;
}) {
  const { preferredUnit } = useGlucose();
  const { formatTime, formatMeasurementValue, glucoseContextLabels } = useGlucoseView();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Edit glucose reading ${measurement.id}`} onPress={onPress} className="min-h-[74px] flex-row items-start px-lg pt-md">
      <Text className="w-[68px] pt-sm text-[15px] font-bold text-text-muted">{formatTime(measurement.measuredAt)}</Text>
      <View className="min-h-[62px] w-[40px] items-center">
        <View className="h-[36px] w-[36px] items-center justify-center rounded-[18px] bg-[#FEEEEE]">
          <View className="h-[17px] w-[17px] rounded-bl-[9px] rounded-br-[9px] rounded-tl-[9px] bg-[#F97066] rotate-[45deg]" />
        </View>
        {showLine ? <View className="w-[1px] flex-1 bg-border" /> : null}
      </View>
      <View className="min-h-[62px] flex-1 gap-xs border-b border-border pt-sm" style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>
        <Text className="text-base font-black text-text">
          {formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}
        </Text>
        <Text className="text-[14px] font-semibold text-text-muted">{glucoseContextLabels[measurement.context]}</Text>
      </View>
      <Text className="pt-sm text-[24px] font-bold text-disabled">{">"}</Text>
    </Pressable>
  );
}
