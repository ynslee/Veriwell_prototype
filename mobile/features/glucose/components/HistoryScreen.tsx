import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import type { Href } from "expo-router";
import { CalendarBlankIcon, CaretDownIcon } from "phosphor-react-native";

import { EmptyState } from "../../../components/EmptyState";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";
import type { GlucoseMeasurement } from "../types";
import { Text } from "../../../components/ui/Text";
import { colors, sizing } from "../../../constants/tokens";
import { GlucoseHistoryRow } from "./GlucoseHistoryRow";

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
        <Text variant="page-title" weight="black">Review</Text>
      </View>

      <View className="mb-lg -mx-screen-x flex-row items-stretch justify-between border-b border-border px-screen-x md:-mx-xxl md:px-xxl lg:-mx-3xl lg:px-3xl">
        {/* eslint-disable-next-line design-system/no-arbitrary-values -- Preserve the existing 3dp active-tab stroke pending a tab-indicator token. */}
        <Text variant="body" weight="extrabold" tone="primary" className="min-w-0 flex-1 border-b-[3px] border-primary pb-md text-center">History</Text>
        <Text variant="body" weight="extrabold" tone="muted" className="min-w-0 flex-1 pb-md text-center opacity-placeholder">Trends</Text>
        <Text variant="body" weight="extrabold" tone="muted" className="min-w-0 flex-1 pb-md text-center opacity-placeholder">Reports</Text>
      </View>

      <View className="mb-md items-start">
        <View className="min-h-touch-compact max-w-full flex-row items-center gap-sm rounded-full border border-border bg-surface px-md py-sm opacity-placeholder">
          <CalendarBlankIcon size={sizing["icon-sm"]} color={colors.textMuted} />
          <Text variant="body" weight="extrabold" constrained className="min-w-0 shrink">{isRemote ? "All dates" : "Today"}</Text>
          <CaretDownIcon size={sizing["icon-xs"]} color={colors.textMuted} />
        </View>
      </View>

      <View className="mb-xl flex-row flex-wrap gap-sm">
        {filterLabels.map((label, index) => (
          <View
            key={label}
            className={`min-h-touch-compact max-w-full justify-center rounded-full border px-lg py-sm ${index === 0 ? "border-primary bg-primary" : "border-border bg-surface"} ${index > 0 ? "opacity-placeholder" : ""}`}
          >
            <Text
              variant="small" weight="extrabold" tone={index === 0 ? "inverse" : "muted"} constrained className="text-center"
            >
              {label}
            </Text>
          </View>
        ))}
      </View>

      {isRemote ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh glucose history"
          disabled={historyFetching} onPress={() => { void refreshHistory(); }} className="mb-lg min-h-touch-compact justify-center">
          <Text variant="small" weight="bold" tone="primary" constrained>{historyFetching ? "Refreshing…" : "Refresh history"}</Text>
        </Pressable>
      ) : null}
      {historyLoading ? <ActivityIndicator accessibilityLabel="Loading glucose history" /> : null}
      {historyError ? (
        <Text accessibilityLiveRegion="polite" variant="small" tone="danger" className="mb-lg">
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
              <Text variant="body" weight="extrabold" tone="muted" className="px-lg pt-lg">{dayLabel}</Text>
              {dayMeasurements.map((measurement, index) => (
                <GlucoseHistoryRow
                  key={measurement.id}
                  measurement={measurement}
                  showLine={index < dayMeasurements.length - 1}
                  readOnly={isRemote}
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
          disabled={historyFetching} onPress={() => { void loadMoreHistory(); }} className="mt-lg min-h-touch-compact items-center justify-center">
          <Text variant="small" weight="bold" tone="primary" constrained className="text-center">{historyLoadingMore ? "Loading…" : "Load older readings"}</Text>
        </Pressable>
      ) : null}
    </ScreenContainer>
  );
}
