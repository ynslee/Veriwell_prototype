import { Pressable, ScrollView, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { DateTimeFields } from "../../../components/DateTimeFields";
import { MealAction, MealCard, MealField, MealUseButton } from "./MealUI";
import type { MealFlow } from "../hooks/useMealFlow";
import { MealHistoryStatus } from "./MealHistoryStatus";

const mealTypes = [
  { value: "breakfast", label: "meals:form.type.options.breakfast" },
  { value: "lunch", label: "meals:form.type.options.lunch" },
  { value: "dinner", label: "meals:form.type.options.dinner" },
  { value: "snack", label: "meals:form.type.options.snack" },
  { value: "other", label: "meals:form.type.options.other" }
] as const;

export function LogMeal({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <>
    <Text variant="page-title">{t("meals:entry.heading")}</Text>
    <Text variant="body" tone="muted">{t("meals:entry.description")}</Text>
    <MealDetails model={m} />
    <MealCard>
      <Text variant="title">{t("meals:entry.photo.title")}</Text>
      <Text variant="small" tone="muted">{t("meals:entry.photo.description")}</Text>
      <MealAction label={t("meals:entry.photo.action")} onPress={() => m.beginLogging("photo")} />
    </MealCard>
    <MealCard>
      <Text variant="title">{t("meals:entry.manual.title")}</Text>
      <Text variant="small" tone="muted">{t("meals:entry.manual.description")}</Text>
      <MealAction label={t("meals:entry.manual.action")} onPress={() => m.beginLogging("search")} />
    </MealCard>
    <MealCard>
      <Text variant="section-title">{t("meals:entry.recent.title")}</Text>
      <Text variant="small" tone="muted">{t("meals:entry.recent.description")}</Text>
      <MealHistoryStatus model={m} />
      {m.session.saved.length ? m.session.saved.slice(0, 3).map(meal => <View key={meal.id} className="flex-row items-center gap-md py-sm">
        <Pressable accessibilityRole="button" accessibilityLabel={meal.name} accessibilityHint={t("meals:history.viewLabel")}
          onPress={() => m.viewSaved(meal)} className="min-h-touch-compact min-w-0 flex-1 justify-center gap-sm">
          <Text variant="body" weight="semibold">{meal.name}</Text>
          <Text variant="caption" tone="muted">{m.formatDateTime(meal.loggedAt)}</Text>
        </Pressable>
        <MealUseButton mealName={meal.name} onPress={() => m.reuse(meal)} />
      </View>) : !m.historyLoading && !m.historyError ? <Text variant="small" tone="muted">{t("meals:entry.recent.empty")}</Text> : null}
      <MealAction secondary label={t("meals:entry.recent.viewAll")} onPress={() => m.go("history")} />
    </MealCard>
  </>;
}

export function MealDetails({ model: m, hint }: { model: MealFlow; hint?: string }) {
  const { t } = m;
  const dateTimeMessages = {
    dateFormat: () => t("meals:form.date.format"),
    futureYear: () => t("meals:form.date.futureYear"),
    invalidDate: () => t("meals:form.date.invalidDate"),
    invalidTime: () => t("meals:form.time.invalidTime"),
    invalidLocalTime: () => t("meals:form.time.invalidLocalTime"),
    futureMeasurement: () => t("meals:form.time.future"),
    oldMeasurement: () => t("meals:form.date.tooOld")
  };
  return <MealCard>
      <MealField inputRef={m.mealNameRef} error={m.nameError ? t("meals:form.name.required") : undefined} label={t("meals:form.name.label")} value={m.metadata.name} maxLength={100} placeholder={t("meals:form.name.placeholder")} onChangeText={value => m.changeMetadata("name", value)} />
      <View className="gap-sm py-sm" accessibilityRole="radiogroup" accessibilityLabel={t("meals:form.type.label")}>
        <Text variant="label">{t("meals:form.type.label")}</Text>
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
      <DateTimeFields
        date={{
          label: t("meals:form.date.label"),
          value: m.metadata.date,
          minimum: m.minimumDate,
          error: m.dateError ? dateTimeMessages[m.dateError]() : undefined,
          onChange: value => m.changeMetadata("date", value),
          onBlur: () => m.blurDateTime("date")
        }}
        time={{
          label: t("meals:form.time.label"),
          value: m.metadata.time,
          error: m.timeError ? dateTimeMessages[m.timeError]() : undefined,
          onChange: value => m.changeMetadata("time", value),
          onBlur: () => m.blurDateTime("time")
        }}
      />
      <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">{!m.metadataValid ? t("meals:form.hints.incomplete") : hint ?? t("meals:form.hints.unsaved")}</Text>
    </MealCard>;
}
