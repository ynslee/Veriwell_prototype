import { ActivityIndicator, Pressable, Switch, View } from "react-native";
import { CaretDownIcon, CaretUpIcon, InfoIcon, TrashIcon } from "phosphor-react-native";
import { Text } from "../../../components/ui/Text";
import { colors, sizing } from "../../../constants/tokens";
import { formatNumber } from "../../../src/i18n/format";
import { IngredientRows, MealAction, MealCard, MealChip, MealDialog, MealField, MealUseButton } from "./MealUI";
import type { MealFlow } from "../hooks/useMealFlow";
import { useFoodName } from "../hooks/useFoodName";

export function MealSummary({ model: m }: { model: MealFlow }) {
  const { t } = m;
  const foodName = useFoodName();
  const readOnly = !!m.viewed;
  const labels = [t("today:meal.carbs"), t("today:meal.protein"), t("today:meal.fat")];
  const values = [m.totals.carbs, m.totals.protein, m.totals.fat];
  const barColors = [colors.primary, colors.purple, colors.careTeam];
  return <>
    <Text variant="page-title">{m.activeMeal.name}</Text>
    <Text variant="body" tone="muted">{m.formatDateTime(m.activeMeal.measuredAt)}</Text>
    {m.previewLoading ? <ActivityIndicator accessibilityLabel={t("today:meal.loading")} /> : null}
    {m.previewError ? <><Text variant="small" tone="danger" accessibilityRole="alert">{t("today:meal.previewError")}</Text><MealAction secondary label={t("today:meal.retry")} onPress={() => { void m.retryPreview(); }} /></> : null}
    {m.showGi ? <MealCard>
      <View className="flex-row items-center gap-sm">
        <View className="min-w-0 flex-1 gap-xs"><Text variant="label">{t("today:meal.estimatedGi")}</Text><Text variant="caption" tone="muted">{t("today:meal.illustrative")}</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("today:meal.giInfo")} accessibilityState={{ expanded: m.giOpen }} aria-expanded={m.giOpen} onPress={() => m.setGiOpen(!m.giOpen)} className="size-touch-compact items-center justify-center">
          <InfoIcon size={sizing["icon-md"]} color={colors.primary} />
        </Pressable>
      </View>
      <Text variant="headline">{m.totals.gi?.status === "estimated" ? t("today:meal.giEstimated", { value: m.totals.gi.value, category: m.totals.gi.category }) : t("today:meal.giUnavailable")}</Text>
      <Text variant="small" tone="muted">{t(m.totals.gi?.status === "estimated" ? "today:meal.giSourceNotice" : "today:meal.giUnavailableNotice")}</Text>
    </MealCard> : null}
    <View className="gap-sm rounded-xl border border-border bg-surface p-lg">
      <Text variant="section-title">{t("today:meal.macroTitle")}</Text>
      {m.showMacroSplit ? <Text variant="caption" tone="muted">{t("today:meal.byGrams")}</Text> : null}
      {m.showMacroSplit ? m.totals.known ? <>
        <View accessible accessibilityLabel={t("today:meal.macroTitle")} className="h-md flex-row overflow-hidden rounded-full bg-surface-muted my-xs">
          {m.totals.ratios.map((ratio, index) => <View key={labels[index]} style={{ width: `${Number(ratio ?? 0)}%`, backgroundColor: barColors[index] }} />)}
        </View>
        <View className="flex-row gap-sm">{labels.map((label, index) => <View key={label}
          accessible accessibilityLabel={`${label}: ${t("today:meal.macroValue", { value: formatNumber(Number(values[index]), { maximumFractionDigits: 1 }), ratio: m.totals.ratios[index] === null ? "—" : formatNumber(Number(m.totals.ratios[index]) / 100, { style: "percent", maximumFractionDigits: 1 }) })}`}
          className="min-w-0 flex-1 gap-sm">
          <View className="flex-row items-center gap-sm">
            <View className="size-sm shrink-0 rounded-full" style={{ backgroundColor: barColors[index] }} />
            <Text variant="small" className="min-w-0 flex-1">{label}</Text>
          </View>
          <Text variant="page-title" weight="bold">
            {formatNumber(Number(values[index]), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
            <Text variant="small" weight="regular" tone="muted">{` ${t("today:meal.macroUnit")}`}</Text>
          </Text>
          <Text variant="small" tone="muted">{m.totals.ratios[index] === null ? "—" : formatNumber(Number(m.totals.ratios[index]) / 100, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 })}</Text>
        </View>)}</View>
      </> : <Text variant="body" tone="muted">{t("today:meal.nutrientsUnavailable")}</Text> : null}
      <View className="gap-sm border-t border-border pt-md mt-sm">
        <View className="flex-row items-center justify-between gap-md">
          <Text variant="small" tone="muted" className="min-w-0 flex-1">{t("today:meal.showKcal")}</Text>
          <Switch disabled={m.saving || m.preferencesSaving} accessibilityLabel={t("today:meal.showKcal")} value={m.session.showCalories} onValueChange={m.toggleCalories} />
        </View>
        {m.session.showCalories ? (!m.activeMeal.ingredients.length ? <Text variant="small" tone="muted">{t("today:meal.energyEmpty")}</Text>
          : m.totals.calories !== null ? <>
            <Text variant="page-title" weight="bold" accessibilityLabel={t("today:meal.energyValue", { value: formatNumber(Number(m.totals.calories), { maximumFractionDigits: 0 }), unit: m.totals.energyUnit })}>
              {formatNumber(Number(m.totals.calories), { maximumFractionDigits: 0 })}
              <Text variant="small" weight="regular" tone="muted">{` ${m.totals.energyUnit}`}</Text>
            </Text>
            <Text variant="caption" tone="muted">{t("today:meal.energyEstimateNotice")}</Text>
          </> : <Text variant="small" tone="muted">{t("today:meal.energyUnavailable")}</Text>) : null}
        {m.error === "preferences" ? <Text variant="small" tone="danger" accessibilityRole="alert">{t("today:meal.preferencesError")}</Text> : null}
      </View>
      <Text variant="caption" tone="muted" className="mt-xs">{t(m.isMockMode ? "today:meal.compositionNotice" : "today:meal.snapshotNotice")}</Text>
    </View>
    <MealCard>
      <View className="flex-row flex-wrap items-center justify-between gap-sm">
        <Text variant="label">{t("today:meal.ingredientCount", { count: m.activeMeal.ingredients.length })}</Text>
        {!readOnly ? <Pressable accessibilityRole="button" onPress={() => m.go("search")} className="min-h-touch-compact justify-center px-sm"><Text variant="small" tone="primary">{t("today:meal.edit")}</Text></Pressable> : null}
      </View>
      <Text variant="small" tone="muted">{m.activeMeal.ingredients.map(item => item.food ? foodName(item.food) : item.name).join(", ")}</Text>
      {readOnly ? <><Text variant="label">{t("today:meal.notes")}</Text><Text variant="body">{m.activeMeal.notes || t("today:meal.noNotes")}</Text></> : <MealField label={t("today:meal.notes")} value={m.activeMeal.notes} multiline maxLength={1000} placeholder={t("today:meal.notesPlaceholder")} onChangeText={notes => m.updateDraft({ notes })} />}
    </MealCard>
    <MealAdvanced model={m} summary />
    {m.error === "save" ? <Text variant="small" tone="danger" accessibilityRole="alert">{t("today:meal.saveError")}</Text> : null}
    {readOnly ? <>
      <MealAction label={t("today:meal.edit")} onPress={() => { if (m.viewed) m.editSaved(m.viewed); }} disabled={!m.canManageMeals} />
      <Pressable accessibilityRole="button" accessibilityLabel={t("today:meal.deleteSavedMeal", { name: m.activeMeal.name })}
        disabled={!m.canManageMeals} onPress={() => { if (m.viewed) m.requestDelete(m.viewed); }}
        className="min-h-button flex-row items-center justify-center gap-sm rounded-md border border-border px-lg py-md">
        <TrashIcon size={sizing["icon-sm"]} color={colors.danger} />
        <Text variant="body-lg" weight="bold" tone="danger" constrained>{t("today:meal.confirmDelete")}</Text>
      </Pressable>
      <DeleteMealDialog model={m} />
    </> : <MealAction label={t("today:meal.saveMeal")} onPress={m.save} disabled={!m.canSave || !m.activeMeal.ingredients.length} />}
    <MealAction secondary label={t("today:meal.nutritionPreferences")} onPress={() => m.setCaloriesOpen(true)} />
    <MealDialog title={t("today:meal.giInfo")} open={m.giOpen} close={() => m.setGiOpen(false)}><Text variant="body">{t("today:meal.giExplanation")}</Text></MealDialog>
    <MealDialog title={t("today:meal.nutritionPreferences")} open={m.caloriesOpen} close={() => m.setCaloriesOpen(false)}>
      <View className="flex-row flex-wrap items-center justify-between gap-md"><Text variant="body">{t("today:meal.showCalories")}</Text><Switch disabled={m.saving || m.preferencesSaving} accessibilityLabel={t("today:meal.showCalories")} value={m.session.showCalories} onValueChange={m.toggleCalories} /></View>
      {m.error === "preferences" ? <Text variant="small" tone="danger" accessibilityRole="alert">{t("today:meal.preferencesError")}</Text> : null}
      <Text variant="small" tone="muted">{t("today:meal.calorieNotice")}</Text>
    </MealDialog>
  </>;
}
export function SavedMeals({ model: m }: { model: MealFlow }) {
  const { t } = m;
  if (m.step === "saved") return <>
    <Text variant="page-title">{m.savedWasEdit ? t("today:meal.updatedTitle") : t("today:meal.savedTitle")}</Text>
    <Text variant="title">{m.viewed?.name}</Text>
    <Text variant="body" tone="muted">{m.isMockMode ? (m.savedWasEdit ? t("today:meal.updatedNotice") : t("today:meal.savedNotice")) : t("today:meal.savedLiveNotice")}</Text>
    <MealAction label={t("today:meal.history")} onPress={() => m.go("history")} />
  </>;
  return <>
      <Text variant="page-title">{t("today:meal.history")}</Text>
      <MealField inset label={t("today:meal.searchSavedMeals")} placeholder={t("today:meal.searchSavedPlaceholder")} value={m.savedQuery} onChangeText={m.setSavedQuery} autoCorrect={false} />
      {m.session.saved.length && !m.filteredSavedMeals.length ? <Text variant="body" tone="muted">{t("today:meal.noSavedMatches")}</Text> : null}
      {m.historyLoading ? <ActivityIndicator accessibilityLabel={t("today:meal.loading")} /> : null}
      {!m.session.saved.length && !m.historyLoading && !m.historyError ? <Text variant="body" tone="muted">{t("today:meal.noRecent")}</Text> : null}
      {m.filteredSavedMeals.map(meal => <MealCard key={meal.id}>
        <View className="flex-row flex-wrap items-start justify-between gap-sm">
          <Text variant="title" className="min-w-0 flex-1">{meal.name}</Text>
          <View className="flex-row items-center gap-xs">
          {m.canManageMeals ? <Pressable accessibilityRole="button" accessibilityLabel={t("today:meal.editSavedMeal", { name: meal.name })}
            onPress={() => m.editSaved(meal)} className="min-h-touch-compact min-w-touch-compact shrink-0 items-end justify-center px-xs">
            <Text variant="small" weight="semibold" constrained tone="primary">{t("today:meal.edit")}</Text>
          </Pressable> : null}
          <MealUseButton mealName={meal.name} onPress={() => m.reuse(meal)} />
          {m.canManageMeals ? <Pressable accessibilityRole="button" accessibilityLabel={t("today:meal.deleteSavedMeal", { name: meal.name })}
            onPress={() => m.requestDelete(meal)} className="size-touch-compact items-center justify-center">
            <TrashIcon size={sizing["icon-sm"]} color={colors.danger} />
          </Pressable> : null}
          </View>
        </View>
        <Text variant="small" tone="muted">{m.formatDateTime(meal.loggedAt)}</Text>
        <IngredientRows ingredients={meal.ingredients} />
        <MealAction secondary label={t("today:meal.viewSaved")} onPress={() => m.viewSaved(meal)} />
      </MealCard>)}
      {m.moreHistory ? <MealAction secondary label={t("today:meal.loadMore")} onPress={() => { void m.loadMoreHistory(); }} disabled={m.historyLoading} /> : null}
      <DeleteMealDialog model={m} />
  </>;
}

export function MealAdvanced({ model: m, summary = false }: { model: MealFlow; summary?: boolean }) {
  const { t } = m;
  const selectedSymptoms = m.symptomOptions.filter(symptom => m.activeMeal.symptoms.includes(symptom.id));
  return <View className="gap-md">
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: m.advanced }} aria-expanded={m.advanced} onPress={() => m.setAdvanced(!m.advanced)} className="min-h-button flex-row items-center justify-between gap-md">
        <Text variant="label">{t("today:meal.advanced")}</Text>
        {m.advanced ? <CaretUpIcon size={sizing["icon-sm"]} color={colors.muted} /> : <CaretDownIcon size={sizing["icon-sm"]} color={colors.muted} />}
      </Pressable>
      {m.advanced ? <View className="gap-md">
        <Text variant="section-title">{t("today:meal.symptoms")}</Text>
        {summary ? (
          selectedSymptoms.length ? <View className="flex-row flex-wrap gap-sm">
            {selectedSymptoms.map(symptom => <View key={symptom.id} className="rounded-pill bg-primary px-md py-sm">
              <Text variant="small" weight="semibold" tone="inverse">{symptom.label}</Text>
            </View>)}
          </View> : <Text variant="body" tone="muted">{t(m.activeMeal.symptomsAnswer === "unanswered" ? "today:meal.symptomsUnanswered" : "today:meal.noSymptoms")}</Text>
        ) : <>
          <Text variant="caption" tone="muted">{t("today:meal.symptomHint")}</Text>
          {m.vocabularyError ? <Text variant="small" tone="danger">{t("today:meal.symptomsError")}</Text> : null}
          <MealChip label={t("today:meal.noSymptoms")} selected={m.activeMeal.symptomsAnswer === "none"} onPress={m.setNoSymptoms} />
          <View className="flex-row flex-wrap gap-sm">{m.symptomOptions.filter(symptom => !symptom.retired || m.activeMeal.symptoms.includes(symptom.id)).map(symptom => <MealChip key={symptom.id} label={symptom.label} selected={m.activeMeal.symptoms.includes(symptom.id)} onPress={() => m.toggleSymptom(symptom.id)} />)}</View>
        </>}
      </View> : null}
    </View>;
}

function DeleteMealDialog({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return (
      <MealDialog title={t("today:meal.deleteMealTitle")} open={!!m.pendingDelete} close={m.cancelDelete} closeLabel={t("today:meal.cancelDelete")}>
        <Text variant="body">{t("today:meal.deleteMealConfirmation", { name: m.pendingDelete?.name ?? "" })}</Text>
        {m.error === "conflict" ? <>
          <Text variant="small" tone="danger" accessibilityRole="alert">{t("today:meal.conflictError")}</Text>
          <MealAction secondary label={t("today:meal.reloadMeal")} onPress={() => { void m.reloadEditor(); }} />
        </> : null}
        {m.error === "delete" ? <Text variant="small" tone="danger" accessibilityRole="alert">{t("today:meal.deleteMealError")}</Text> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={t("today:meal.confirmDelete")} disabled={m.saving} onPress={m.confirmDelete}
          className="min-h-button items-center justify-center rounded-md bg-danger px-xl py-md">
          <Text variant="body-lg" weight="bold" constrained tone="inverse">{t("today:meal.confirmDelete")}</Text>
        </Pressable>
      </MealDialog>
  );
}
