import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";

import { ReviewHeader } from "../../../components/ReviewHeader";
import { EmptyState } from "../../../components/EmptyState";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { useGlucoseHistoryRecords } from "../../glucose/hooks/useGlucosePresentation";
import { GlucoseHistoryRow } from "../../glucose/components/GlucoseHistoryRow";
import { useHistoryFilters } from "../hooks/useHistoryFilters";
import { HistoryDateFilter } from "./HistoryDateFilter";

export function HistoryScreen() {
  const records = useGlucoseHistoryRecords();
  const filters = useHistoryFilters(records);
  const router = useRouter();

  return (
    <ScreenContainer>
      <ReviewHeader active="History" onSelect={(tab) => router.setParams({ view: tab === "Trends" ? "trends" : "history" })} />

      <HistoryDateFilter filters={filters} />

      <View className="mb-xl flex-row flex-wrap gap-sm">
        {filters.categories.map((label) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={`History category ${label}`}
            accessibilityState={{ selected: filters.category === label }}
            onPress={() => filters.changeCategory(label)}
            className={`min-h-[36px] justify-center rounded-pill border px-lg ${filters.category === label ? "border-primary bg-primary" : "border-border bg-surface"}`}
          >
            <Text
              className={`text-[14px] font-extrabold ${filters.category === label ? "text-surface" : "text-text-muted"}`}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {filters.groups.length === 0 ? (
        <SectionCard title="History">
          <EmptyState title="No records match these filters." />
        </SectionCard>
      ) : (
        <View className="overflow-hidden rounded-md border border-border bg-surface" style={{ borderWidth: StyleSheet.hairlineWidth }}>
          {filters.groups.map(({ date, label: dayLabel, records: dayRecords }) => (
            <View key={date}>
              <Text className="px-lg pt-lg text-[15px] font-extrabold text-text-muted">{dayLabel}</Text>
              {dayRecords.map(({ measurement }, index) => (
                <GlucoseHistoryRow
                  key={measurement.id}
                  measurement={measurement}
                  showLine={index < dayRecords.length - 1}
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
