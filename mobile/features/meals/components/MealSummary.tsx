import { ActivityIndicator, Pressable, Switch, View } from "react-native";
import { CaretDownIcon, CaretUpIcon, InfoIcon, TrashIcon } from "phosphor-react-native";
import { Text } from "../../../components/ui/Text";
import { colors, sizing } from "../../../constants/tokens";
import { formatNumber } from "../../../src/i18n/format";
import { IngredientRows, MealAction, MealCard, MealChip, MealDialog, MealField, MealUseButton } from "./MealUI";
import type { MealFlow } from "../hooks/useMealFlow";
import { useFoodName } from "../hooks/useFoodName";
import { MealHistoryStatus } from "./MealHistoryStatus";
import { MealImages } from "../../images/components/MealImages";

export function MealSummary({ model: m }: { model: MealFlow }) {
  const { t } = m;
  const foodName = useFoodName();
  const readOnly = !!m.viewed;
  const labels = [t("meals:nutrition.macros.carbs"), t("meals:nutrition.macros.protein"), t("meals:nutrition.macros.fat")];
  const values = [m.totals.carbs, m.totals.protein, m.totals.fat];
  const barColors = [colors.primary, colors.purple, colors.careTeam];
  return <>
    {!m.isMockMode && !!m.activeMeal.imageIds?.length ? <MealImages imageIds={m.activeMeal.imageIds} /> : null}
    {m.viewed?.imageAnalysisResults?.some(result => result.status === "outdated") ? <Text testID="meal-image-analysis-outdated" variant="small" tone="muted">{t("meals:photo.editor.outdated")}</Text> : null}
    <Text variant="page-title">{m.activeMeal.name}</Text>
    <Text variant="body" tone="muted">{m.formatDateTime(m.activeMeal.measuredAt)}</Text>
    {m.previewLoading ? <ActivityIndicator accessibilityLabel={t("meals:search.loading")} /> : null}
    {m.previewError ? <><Text variant="small" tone="danger" accessibilityRole="alert">{t("meals:nutrition.previewError")}</Text><MealAction secondary label={t("meals:actions.retry")} onPress={() => { void m.retryPreview(); }} /></> : null}
    {m.showGi ? <MealCard>
      <View className="flex-row items-center gap-sm">
        <View className="min-w-0 flex-1 gap-xs"><Text variant="label">{t("meals:nutrition.gi.title")}</Text><Text variant="caption" tone="muted">{t("meals:nutrition.gi.illustrativeNotice")}</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("meals:nutrition.gi.infoLabel")} accessibilityState={{ expanded: m.giOpen }} aria-expanded={m.giOpen} onPress={() => m.setGiOpen(!m.giOpen)} className="size-touch-compact items-center justify-center">
          <InfoIcon size={sizing["icon-md"]} color={colors.primary} />
        </Pressable>
      </View>
      <Text variant="headline">{m.totals.gi?.status === "estimated" ? t("meals:nutrition.gi.value", { value: m.totals.gi.value, category: m.totals.gi.category }) : t("meals:nutrition.gi.unavailable")}</Text>
      <Text variant="small" tone="muted">{t(m.totals.gi?.status === "estimated" ? "meals:nutrition.gi.sourceNotice" : "meals:nutrition.gi.unavailableNotice")}</Text>
    </MealCard> : null}
    <View className="gap-sm rounded-xl border border-border bg-surface p-lg">
      <Text variant="section-title">{t("meals:nutrition.macros.title")}</Text>
      {m.showMacroSplit ? <Text variant="caption" tone="muted">{t("meals:nutrition.macros.basis")}</Text> : null}
      {m.showMacroSplit ? m.totals.known ? <>
        <View accessible accessibilityLabel={t("meals:nutrition.macros.title")} className="h-md flex-row overflow-hidden rounded-full bg-surface-muted my-xs">
          {m.totals.ratios.map((ratio, index) => <View key={labels[index]} style={{ width: `${Number(ratio ?? 0)}%`, backgroundColor: barColors[index] }} />)}
        </View>
        <View className="flex-row gap-sm">{labels.map((label, index) => <View key={label}
          accessible accessibilityLabel={`${label}: ${t("meals:nutrition.macros.value", { value: formatNumber(Number(values[index]), { maximumFractionDigits: 1 }), ratio: m.totals.ratios[index] === null ? "—" : formatNumber(Number(m.totals.ratios[index]) / 100, { style: "percent", maximumFractionDigits: 1 }) })}`}
          className="min-w-0 flex-1 gap-sm">
          <View className="flex-row items-center gap-sm">
            <View className="size-sm shrink-0 rounded-full" style={{ backgroundColor: barColors[index] }} />
            <Text variant="small" className="min-w-0 flex-1">{label}</Text>
          </View>
          <Text variant="page-title" weight="bold">
            {formatNumber(Number(values[index]), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
            <Text variant="small" weight="regular" tone="muted">{` ${t("meals:nutrition.macros.unit")}`}</Text>
          </Text>
          <Text variant="small" tone="muted">{m.totals.ratios[index] === null ? "—" : formatNumber(Number(m.totals.ratios[index]) / 100, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 })}</Text>
        </View>)}</View>
      </> : <Text variant="body" tone="muted">{t("meals:nutrition.unavailable")}</Text> : null}
      <View className="gap-sm border-t border-border pt-md mt-sm">
        <View className="flex-row items-center justify-between gap-md">
          <Text variant="small" tone="muted" className="min-w-0 flex-1">{t("meals:nutrition.energy.showEnergy")}</Text>
          <Switch disabled={m.saving || m.preferencesSaving} accessibilityLabel={t("meals:nutrition.energy.showEnergy")} value={m.session.showCalories} onValueChange={m.toggleCalories} />
        </View>
        {m.session.showCalories ? (!m.activeMeal.ingredients.length ? <Text variant="small" tone="muted">{t("meals:nutrition.energy.empty")}</Text>
          : m.totals.calories !== null ? <>
            <Text variant="page-title" weight="bold" accessibilityLabel={t("meals:nutrition.energy.value", { value: formatNumber(Number(m.totals.calories), { maximumFractionDigits: 0 }), unit: m.totals.energyUnit })}>
              {formatNumber(Number(m.totals.calories), { maximumFractionDigits: 0 })}
              <Text variant="small" weight="regular" tone="muted">{` ${m.totals.energyUnit}`}</Text>
            </Text>
            <Text variant="caption" tone="muted">{t("meals:nutrition.energy.sourceNotice")}</Text>
          </> : <Text variant="small" tone="muted">{t("meals:nutrition.energy.unavailable")}</Text>) : null}
        {m.error === "preferences" ? <Text variant="small" tone="danger" accessibilityRole="alert">{t("meals:nutrition.preferences.error")}</Text> : null}
      </View>
      <Text variant="caption" tone="muted" className="mt-xs">{t(m.isMockMode ? "meals:nutrition.compositionNotice" : "meals:nutrition.snapshotNotice")}</Text>
    </View>
    <MealCard>
      <View className="flex-row flex-wrap items-center justify-between gap-sm">
        <Text variant="label">{t("meals:ingredients.count", { count: m.activeMeal.ingredients.length })}</Text>
        {!readOnly ? <Pressable accessibilityRole="button" onPress={() => m.go("search")} className="min-h-touch-compact justify-center px-sm"><Text variant="small" tone="primary">{t("meals:actions.edit")}</Text></Pressable> : null}
      </View>
      <Text variant="small" tone="muted">{m.activeMeal.ingredients.map(item => item.food ? foodName(item.food) : item.name).join(", ")}</Text>
      {readOnly ? <><Text variant="label">{t("meals:form.notes.label")}</Text><Text variant="body">{m.activeMeal.notes || t("meals:form.notes.empty")}</Text></> : <MealField label={t("meals:form.notes.label")} value={m.activeMeal.notes} multiline maxLength={1000} placeholder={t("meals:form.notes.placeholder")} onChangeText={notes => m.updateDraft({ notes })} />}
    </MealCard>
    <MealAdvanced model={m} summary />
    {m.error === "save" ? <Text variant="small" tone="danger" accessibilityRole="alert">{t("meals:errors.save")}</Text> : null}
    {readOnly ? <>
      <MealAction label={t("meals:actions.edit")} onPress={() => { if (m.viewed) m.editSaved(m.viewed); }} disabled={!m.canManageMeals} />
      <Pressable accessibilityRole="button" accessibilityLabel={t("meals:history.delete.label", { name: m.activeMeal.name })}
        disabled={!m.canManageMeals} onPress={() => { if (m.viewed) m.requestDelete(m.viewed); }}
        className="min-h-button flex-row items-center justify-center gap-sm rounded-md border border-border px-lg py-md">
        <TrashIcon size={sizing["icon-sm"]} color={colors.danger} />
        <Text variant="body-lg" weight="bold" tone="danger" constrained>{t("meals:history.delete.confirm")}</Text>
      </Pressable>
      <DeleteMealDialog model={m} />
    </> : <MealAction label={t("meals:actions.save")} onPress={m.save} disabled={!m.canSave || !m.activeMeal.ingredients.length} />}
    <MealAction secondary label={t("meals:nutrition.preferences.title")} onPress={() => m.setCaloriesOpen(true)} />
    <MealDialog title={t("meals:nutrition.gi.infoLabel")} open={m.giOpen} close={() => m.setGiOpen(false)}><Text variant="body">{t("meals:nutrition.gi.explanation")}</Text></MealDialog>
    <MealDialog title={t("meals:nutrition.preferences.title")} open={m.caloriesOpen} close={() => m.setCaloriesOpen(false)}>
      <View className="flex-row flex-wrap items-center justify-between gap-md"><Text variant="body">{t("meals:nutrition.energy.showCalories")}</Text><Switch disabled={m.saving || m.preferencesSaving} accessibilityLabel={t("meals:nutrition.energy.showCalories")} value={m.session.showCalories} onValueChange={m.toggleCalories} /></View>
      {m.error === "preferences" ? <Text variant="small" tone="danger" accessibilityRole="alert">{t("meals:nutrition.preferences.error")}</Text> : null}
      <Text variant="small" tone="muted">{t("meals:nutrition.preferences.description")}</Text>
    </MealDialog>
  </>;
}
export function SavedMeals({ model: m }: { model: MealFlow }) {
  const { t } = m;
  if (m.step === "saved") return <>
    <Text variant="page-title">{m.savedWasEdit ? t("meals:saved.updatedTitle") : t("meals:saved.title")}</Text>
    <Text variant="title">{m.viewed?.name}</Text>
    <Text variant="body" tone="muted">{m.isMockMode ? (m.savedWasEdit ? t("meals:saved.updatedDemoNotice") : t("meals:saved.demoNotice")) : t("meals:saved.notice")}</Text>
    <View className="flex-row flex-wrap gap-md">
      <View className="min-w-0 flex-1 basis-1/3">
        <MealAction secondary label={t("meals:saved.goHome")} onPress={m.goHome} />
      </View>
      <View className="min-w-0 flex-1 basis-1/3">
        <MealAction label={t("meals:saved.viewSavedMeals")} onPress={() => m.go("history")} />
      </View>
    </View>
  </>;
  return <>
      <Text variant="page-title">{t("meals:history.title")}</Text>
      <MealField inset label={t("meals:history.searchLabel")} placeholder={t("meals:history.searchPlaceholder")} value={m.savedQuery} onChangeText={m.setSavedQuery} autoCorrect={false} />
      {m.session.saved.length && !m.filteredSavedMeals.length ? <Text variant="body" tone="muted">{t("meals:history.emptySearch")}</Text> : null}
      <MealHistoryStatus model={m} />
      {!m.session.saved.length && !m.historyLoading && !m.historyError ? <Text variant="body" tone="muted">{t("meals:entry.recent.empty")}</Text> : null}
      {m.filteredSavedMeals.map(meal => <MealCard key={meal.id}>
        <View className="flex-row flex-wrap items-start justify-between gap-sm">
          <Text variant="title" className="min-w-0 flex-1">{meal.name}</Text>
          <View className="flex-row items-center gap-xs">
          {m.canManageMeals ? <Pressable accessibilityRole="button" accessibilityLabel={t("meals:history.editLabel", { name: meal.name })}
            onPress={() => m.editSaved(meal)} className="min-h-touch-compact min-w-touch-compact shrink-0 items-end justify-center px-xs">
            <Text variant="small" weight="semibold" constrained tone="primary">{t("meals:actions.edit")}</Text>
          </Pressable> : null}
          <MealUseButton mealName={meal.name} onPress={() => m.reuse(meal)} />
          {m.canManageMeals ? <Pressable accessibilityRole="button" accessibilityLabel={t("meals:history.delete.label", { name: meal.name })}
            onPress={() => m.requestDelete(meal)} className="size-touch-compact items-center justify-center">
            <TrashIcon size={sizing["icon-sm"]} color={colors.danger} />
          </Pressable> : null}
          </View>
        </View>
        <Text variant="small" tone="muted">{m.formatDateTime(meal.loggedAt)}</Text>
        <IngredientRows ingredients={meal.ingredients} />
        <MealAction secondary label={t("meals:history.viewLabel")} onPress={() => m.viewSaved(meal)} />
      </MealCard>)}
      {m.moreHistory ? <MealAction secondary label={t("meals:actions.loadMore")} onPress={() => { void m.loadMoreHistory(); }} disabled={m.historyLoading} /> : null}
      <DeleteMealDialog model={m} />
  </>;
}

export function MealAdvanced({ model: m, summary = false }: { model: MealFlow; summary?: boolean }) {
  const { t } = m;
  const selectedSymptoms = m.symptomOptions.filter(symptom => m.activeMeal.symptoms.includes(symptom.id));
  return <View className="gap-md">
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: m.advanced }} aria-expanded={m.advanced} onPress={() => m.setAdvanced(!m.advanced)} className="min-h-button flex-row items-center justify-between gap-md">
        <Text variant="label">{t("meals:form.advanced")}</Text>
        {m.advanced ? <CaretUpIcon size={sizing["icon-sm"]} color={colors.muted} /> : <CaretDownIcon size={sizing["icon-sm"]} color={colors.muted} />}
      </Pressable>
      {m.advanced ? <View className="gap-md">
        <Text variant="section-title">{t("meals:symptoms.title")}</Text>
        {summary ? (
          selectedSymptoms.length ? <View className="flex-row flex-wrap gap-sm">
            {selectedSymptoms.map(symptom => <View key={symptom.id} className="rounded-pill bg-primary px-md py-sm">
              <Text variant="small" weight="semibold" tone="inverse">{symptom.label}</Text>
            </View>)}
          </View> : <Text variant="body" tone="muted">{t(m.activeMeal.symptomsAnswer === "unanswered" ? "meals:symptoms.unanswered" : "meals:symptoms.none")}</Text>
        ) : <>
          <Text variant="caption" tone="muted">{t("meals:symptoms.hint")}</Text>
          {m.vocabularyError ? <Text variant="small" tone="danger">{t("meals:symptoms.loadError")}</Text> : null}
          <MealChip label={t("meals:symptoms.none")} selected={m.activeMeal.symptomsAnswer === "none"} onPress={m.setNoSymptoms} />
          <View className="flex-row flex-wrap gap-sm">{m.symptomOptions.filter(symptom => !symptom.retired || m.activeMeal.symptoms.includes(symptom.id)).map(symptom => <MealChip key={symptom.id} label={symptom.label} selected={m.activeMeal.symptoms.includes(symptom.id)} onPress={() => m.toggleSymptom(symptom.id)} />)}</View>
        </>}
      </View> : null}
    </View>;
}

function DeleteMealDialog({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return (
      <MealDialog title={t("meals:history.delete.title")} open={!!m.pendingDelete} close={m.cancelDelete} closeLabel={t("meals:history.delete.cancel")}>
        <Text variant="body">{t("meals:history.delete.confirmation", { name: m.pendingDelete?.name ?? "" })}</Text>
        {m.error === "conflict" ? <>
          <Text variant="small" tone="danger" accessibilityRole="alert">{t("meals:errors.conflict")}</Text>
          <MealAction secondary label={t("meals:errors.reloadAction")} onPress={() => { void m.reloadEditor(); }} />
        </> : null}
        {m.error === "delete" ? <Text variant="small" tone="danger" accessibilityRole="alert">{t("meals:history.delete.error")}</Text> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={t("meals:history.delete.confirm")} disabled={m.saving} onPress={m.confirmDelete}
          className="min-h-button items-center justify-center rounded-md bg-danger px-xl py-md">
          <Text variant="body-lg" weight="bold" constrained tone="inverse">{t("meals:history.delete.confirm")}</Text>
        </Pressable>
      </MealDialog>
  );
}
