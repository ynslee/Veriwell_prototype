import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { ReviewHeader } from "../../../components/ReviewHeader";
import { EmptyState } from "../../../components/EmptyState";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { GlucoseHistoryRow } from "../../glucose/components/GlucoseHistoryRow";
import { useReviewHistory } from "../hooks/useReviewHistory";
import { MealHistoryRow } from "./MealHistoryRow";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { HistoryDateFilter } from "./HistoryDateFilter";
import { Text } from "../../../components/ui/Text";

export function HistoryScreen() {
  const { t } = useTranslation(["history"]);
  const history = useReviewHistory();
  const { filters, groups } = history;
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

      {history.loading || history.loadingMore ? <ActivityIndicator accessibilityLabel={t("history:screen.loading")} /> : null}
      {history.mealError ? <View className="mb-md gap-sm">
        <Text variant="small" tone="danger" accessibilityRole="alert">{t("history:screen.mealError")}</Text>
        <PrimaryButton variant="secondary" label={t("history:screen.retryMeals")} accessibilityLabel={t("history:screen.retryMeals")} onPress={() => { void history.retryMeals(); }} />
      </View> : null}
      {history.glucoseError ? <View className="mb-md gap-sm">
        <Text variant="small" tone="danger" accessibilityRole="alert">{t("history:screen.glucoseError")}</Text>
        <PrimaryButton variant="secondary" label={t("history:screen.retryGlucose")} accessibilityLabel={t("history:screen.retryGlucose")} onPress={() => { void history.retryGlucose(); }} />
      </View> : null}
      {groups.length === 0 && !history.loading && !history.hasMore && !history.mealError && !history.glucoseError ? (
        <SectionCard title={t("history:screen.title")}>
          <EmptyState title={t("history:screen.emptyMessage")} />
        </SectionCard>
      ) : groups.length ? (
        <View className="overflow-hidden rounded-md border border-border bg-surface" style={{ borderWidth: StyleSheet.hairlineWidth }}>
          {groups.map(({ date, label: dayLabel, records: dayRecords }) => (
            <View key={date}>
              <Text variant="body" weight="extrabold" tone="muted" className="px-lg pt-lg">{dayLabel}</Text>
              {dayRecords.map((record, index) => record.category === "Glucose" ? (
                <GlucoseHistoryRow key={`glucose:${record.id}`} measurement={record.measurement} showLine={index < dayRecords.length - 1}
                  onPress={() => router.push({ pathname: "/glucose/[id]", params: { id: record.id } })} />
              ) : (
                <MealHistoryRow key={`meal:${record.id}`} meal={record.meal} showLine={index < dayRecords.length - 1}
                  onPress={() => router.push({ pathname: "/meals/[id]", params: { id: record.id } })} />
              ))}
            </View>
          ))}
        </View>
      ) : null}
      {history.hasMore ? <View className="mt-md gap-sm">
        <Text variant="small" tone="muted">{t("history:screen.moreAvailable")}</Text>
        <PrimaryButton variant="secondary" label={t("history:screen.loadMore")} accessibilityLabel={t("history:screen.loadMore")} disabled={history.loading || history.loadingMore} onPress={() => { void history.loadMore(); }} />
      </View> : null}
    </ScreenContainer>
  );
}
