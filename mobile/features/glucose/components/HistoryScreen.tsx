import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import type { Href } from "expo-router";
import { CalendarBlankIcon, CaretDownIcon, CaretRightIcon } from "phosphor-react-native";

import { EmptyState } from "../../../components/EmptyState";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";
import type { GlucoseMeasurement } from "../types";
import AppIcon from "../../../components/icons/AppIcon";

const filterLabels = ["All", "Glucose", "Meals", "Meds", "Activity"];

export function HistoryScreen() {
  const {
    measurements, isRemote, historyLoading, historyFetching, historyError,
    hasMoreHistory, historyLoadingMore, loadMoreHistory, refreshHistory
  } = useGlucose();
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
          <CalendarBlankIcon size={18} color="#667085" />
          <Text className="text-[15px] font-extrabold text-text">{isRemote ? "All dates" : "Today"}</Text>
          <CaretDownIcon size={16} color="#667085" />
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

      {isRemote ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh glucose history"
          disabled={historyFetching} onPress={() => { void refreshHistory(); }} className="mb-lg min-h-[44px] justify-center">
          <Text className="font-bold text-primary">{historyFetching ? "Refreshing…" : "Refresh history"}</Text>
        </Pressable>
      ) : null}
      {historyLoading ? <ActivityIndicator accessibilityLabel="Loading glucose history" /> : null}
      {historyError ? (
        <Text accessibilityLiveRegion="polite" className="mb-lg text-base text-danger">
          Could not load glucose history. {historyError}
        </Text>
      ) : null}
      {!historyLoading && !historyError && measurements.length === 0 ? (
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
      {hasMoreHistory ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Load older glucose readings"
          disabled={historyFetching} onPress={() => { void loadMoreHistory(); }} className="mt-lg min-h-[44px] items-center justify-center">
          <Text className="font-bold text-primary">{historyLoadingMore ? "Loading…" : "Load older readings"}</Text>
        </Pressable>
      ) : null}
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
  const { preferredUnit, isRemote } = useGlucose();
  const { formatTime, formatMeasurementValue, glucoseContextLabels } = useGlucoseView();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${isRemote ? "View" : "Edit"} glucose reading ${measurement.id}`} onPress={onPress} className="min-h-[74px] flex-row items-start px-lg pt-md">
      <Text className="w-[68px] pt-sm text-[15px] font-bold text-text-muted">{formatTime(measurement.measuredAt)}</Text>
      <View className="min-h-[62px] w-[40px] items-center">
        <View className="h-[36px] w-[36px] items-center justify-center rounded-[18px] bg-[#FEEEEE]">
          <AppIcon name="glucose" size={22} color="#F97066" />
        </View>
        {showLine ? <View className="w-[1px] flex-1 bg-border" /> : null}
      </View>
      <View className="min-h-[62px] flex-1 gap-xs border-b border-border pt-sm" style={{ borderBottomWidth: StyleSheet.hairlineWidth }}>
        <Text className="text-base font-black text-text">
          {formatMeasurementValue(measurement, preferredUnit)} {preferredUnit}
        </Text>
        <Text className="text-[14px] font-semibold text-text-muted">{glucoseContextLabels[measurement.context]}</Text>
      </View>
      <CaretRightIcon size={20} color="#98A2B3" style={{ marginTop: 4 }} />
    </Pressable>
  );
}
