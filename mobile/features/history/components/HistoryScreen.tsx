import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter, type Href } from "expo-router";

import { ReviewHeader } from "../../../components/ReviewHeader";
import { EmptyState } from "../../../components/EmptyState";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { useGlucoseHistoryRecords } from "../../glucose/hooks/useGlucosePresentation";
import { GlucoseHistoryRow } from "../../glucose/components/GlucoseHistoryRow";
import { useHistoryFilters } from "../hooks/useHistoryFilters";
import { HistoryDateFilter } from "./HistoryDateFilter";
import { Text } from "../../../components/ui/Text";

export function HistoryScreen() {
  const { t } = useTranslation(["history"]);
  const records = useGlucoseHistoryRecords();
  const filters = useHistoryFilters(records);
  const router = useRouter();

  return (
    <ScreenContainer>
      <ReviewHeader active="History" onSelect={(tab) => router.setParams({ view: tab === "Trends" ? "trends" : "history" })} />

      <HistoryDateFilter filters={filters} />

      <View className="mb-xl flex-row flex-wrap gap-sm">
        {filters.categories.map(({ value, label }) => (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityLabel={t("history:filters.categoryLabel", { category: label })}
            accessibilityState={{ selected: filters.category === value }}
            onPress={() => filters.changeCategory(value)}
            className={`min-h-touch-compact max-w-full justify-center rounded-full border px-lg py-sm ${filters.category === value ? "border-primary bg-primary" : "border-border bg-surface"}`}
          >
            <Text
              variant="small" weight="extrabold" tone={filters.category === value ? "inverse" : "muted"} constrained className="text-center"
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {filters.groups.length === 0 ? (
        <SectionCard title={t("history:screen.title")}>
          <EmptyState title={t("history:screen.emptyMessage")} />
        </SectionCard>
      ) : (
        <View className="overflow-hidden rounded-md border border-border bg-surface" style={{ borderWidth: StyleSheet.hairlineWidth }}>
          {filters.groups.map(({ date, label: dayLabel, records: dayRecords }) => (
            <View key={date}>
              <Text variant="body" weight="extrabold" tone="muted" className="px-lg pt-lg">{dayLabel}</Text>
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
