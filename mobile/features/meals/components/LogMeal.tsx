import { Pressable, ScrollView, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { TimeInput } from "../../../components/TimeInput";
import { MealAction, MealCard, MealField, MealUseButton } from "./MealUI";
import type { MealFlow } from "../hooks/useMealFlow";
import { MealHistoryStatus } from "./MealHistoryStatus";

const mealTypes = [
  { value: "breakfast", label: "today:meal.types.breakfast" },
  { value: "lunch", label: "today:meal.types.lunch" },
  { value: "dinner", label: "today:meal.types.dinner" },
  { value: "snack", label: "today:meal.types.snack" },
  { value: "other", label: "today:meal.types.other" }
] as const;

export function LogMeal({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <>
    <Text variant="page-title">{t("today:meal.startTitle")}</Text>
    <Text variant="body" tone="muted">{t("today:meal.startDescription")}</Text>
    <MealDetails model={m} />
    {m.isMockMode ? <MealCard>
      <Text variant="title">{t("today:meal.aiTitle")}</Text>
      <Text variant="small" tone="muted">{t("today:meal.aiDescription")}</Text>
      <MealAction label={t("today:meal.addPhoto")} onPress={() => m.beginLogging("photo")} />
    </MealCard> : null}
    <MealCard>
      <Text variant="title">{t("today:meal.manualTitle")}</Text>
      <Text variant="small" tone="muted">{t("today:meal.manualDescription")}</Text>
      <MealAction label={t("today:meal.logManually")} onPress={() => m.beginLogging("search")} />
    </MealCard>
    <MealCard>
      <Text variant="section-title">{t("today:meal.recentTitle")}</Text>
      <Text variant="small" tone="muted">{t("today:meal.recentDescription")}</Text>
      <MealHistoryStatus model={m} />
      {m.session.saved.length ? m.session.saved.slice(0, 3).map(meal => <View key={meal.id} className="flex-row items-center gap-md py-sm">
        <Pressable accessibilityRole="button" accessibilityLabel={meal.name} accessibilityHint={t("today:meal.viewSaved")}
          onPress={() => m.viewSaved(meal)} className="min-h-touch-compact min-w-0 flex-1 justify-center gap-sm">
          <Text variant="body" weight="semibold">{meal.name}</Text>
          <Text variant="caption" tone="muted">{m.formatDateTime(meal.loggedAt)}</Text>
        </Pressable>
        <MealUseButton mealName={meal.name} onPress={() => m.reuse(meal)} />
      </View>) : !m.historyLoading && !m.historyError ? <Text variant="small" tone="muted">{t("today:meal.noRecent")}</Text> : null}
      <MealAction secondary label={t("today:meal.seeAllSavedMeals")} onPress={() => m.go("history")} />
    </MealCard>
  </>;
}

export function MealDetails({ model: m, hint }: { model: MealFlow; hint?: string }) {
  const { t } = m;
  return <MealCard>
      <MealField inputRef={m.mealNameRef} error={m.nameError ? t("today:meal.nameRequired") : undefined} label={t("today:meal.mealName")} value={m.metadata.name} maxLength={100} placeholder={t("today:meal.namePlaceholder")} onChangeText={value => m.changeMetadata("name", value)} />
      <View className="gap-sm py-sm" accessibilityRole="radiogroup" accessibilityLabel={t("today:meal.mealType")}>
        <Text variant="label">{t("today:meal.mealType")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
          contentContainerClassName="grow flex-row gap-xs">
          {mealTypes.map(({ value, label }) => {
            const selected = m.session.draft.mealType === value;
            return <Pressable key={value}
              accessibilityRole="radio"
              accessibilityLabel={t(label)}
              accessibilityState={{ checked: selected }}
              onPress={() => m.updateDraft({ mealType: value })}
              className={`min-h-touch-compact min-w-touch-compact grow shrink-0 items-center justify-center rounded-pill border px-xs py-sm ${selected ? "border-primary bg-primary" : "border-border bg-surface-muted"}`}
            >
              <Text variant="caption" weight="semibold" constrained numberOfLines={1} tone={selected ? "inverse" : "default"} className="text-center">{t(label)}</Text>
            </Pressable>;
          })}
        </ScrollView>
      </View>
      <View className="flex-row flex-wrap items-end gap-md">
        <View className="min-w-context-tile flex-1 basis-1/3"><MealField label={t("today:meal.date")} value={m.metadata.date} placeholder="DD-MM-YYYY" onChangeText={value => m.changeMetadata("date", value)} /></View>
        <View className="min-w-context-tile flex-1 basis-1/3 gap-xs">
          <Text variant="caption" tone="muted">{t("today:meal.time")}</Text>
          <View className="rounded-md border border-border bg-surface px-md"><TimeInput accessibilityLabel={t("today:meal.time")} value={m.metadata.time} onChangeText={value => m.changeMetadata("time", value)} /></View>
        </View>
      </View>
      {!m.timestamp ? <Text variant="caption" tone="danger">{t("today:meal.dateInvalid")}</Text> : null}
      <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">{!m.metadataValid ? t("today:meal.validDraftSaved") : hint ?? t("today:meal.draftSaved")}</Text>
    </MealCard>;
}
