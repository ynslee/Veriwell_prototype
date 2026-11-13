import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { colors } from "../../../constants/tokens";
import { formatNumber } from "../../../src/i18n/format";
import { IngredientRows, MealAction, MealCard, MealDialog, MealField } from "./MealUI";
import type { MealFlow } from "../hooks/useMealFlow";
import { MealAdvanced } from "./MealSummary";

export function ManualMeal({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <>
    <MealField inset label={t("today:meal.searchLabel")} placeholder={t("today:meal.searchPlaceholder")} value={m.query} onChangeText={m.setQuery} autoCorrect={false} />
    <Text variant="section-title">{t("today:meal.foodResults")}</Text>
    {m.searchNeedsQuery ? <Text variant="small" tone="muted">{t("today:meal.searchMinimum")}</Text> : null}
    {m.searchLoading ? <ActivityIndicator color={colors.primary} accessibilityLabel={t("today:meal.loading")} /> : null}
    {m.searchError ? <MealAction secondary label={t("today:meal.retry")} onPress={m.retrySearch} /> : null}
    {!m.searchLoading && !m.results.length && !m.searchNeedsQuery && !m.searchError ? <Text variant="body" tone="muted">{t("today:meal.noResults")}</Text> : null}
    {m.results.length ? <View className="gap-sm rounded-xl border border-border bg-surface p-lg">{m.results.map((food, index) => <Pressable key={food.id} accessibilityRole="button" accessibilityLabel={t("today:meal.addIngredient", { name: food.name })}
      onPress={() => m.openFood(food)} className={`min-h-touch flex-row items-center gap-sm py-sm ${index < m.results.length - 1 ? "border-b border-border" : ""}`}>
      <View className="min-w-0 flex-1 gap-xs"><Text variant="body" weight="semibold">{food.name}</Text><Text variant="caption" tone="muted">{t("today:meal.choosePortion")}</Text></View>
      <Text variant="small" tone="primary">{t("today:meal.add")}</Text>
    </Pressable>)}</View> : null}
    {m.partialFoods ? <Text variant="small" tone="muted">{t("today:meal.partialFoods")}</Text> : null}
    {m.moreFoods ? <MealAction secondary label={t("today:meal.loadMore")} onPress={() => { void m.loadMoreFoods(); }} disabled={m.searchLoading} /> : null}
    <Text variant="body" weight="semibold">{t("today:meal.cannotFindIngredient")}</Text>
    <MealAction secondary label={t("today:meal.addCustom")} onPress={() => m.setCustomOpen(true)} />
    <Text variant="caption" tone="muted">{t("today:meal.customNotice")}</Text>
    <MealCard>
      <Text variant="section-title">{t("today:meal.ingredientCount", { count: m.session.draft.ingredients.length })}</Text>
      {!m.session.draft.ingredients.length ? <Text variant="body" tone="muted">{t("today:meal.noIngredients")}</Text> : null}
      <IngredientRows ingredients={m.session.draft.ingredients} onEdit={m.openIngredient} onRemove={m.removeIngredient} />
    </MealCard>
    <MealAdvanced model={m} />
    <MealAction label={m.session.editor ? t("today:meal.doneIngredients") : t("today:meal.reviewMeal")} onPress={m.finishIngredients} disabled={!m.session.draft.ingredients.length} />
    <MealDialog title={t("today:meal.addCustom")} open={m.customOpen} close={() => m.setCustomOpen(false)}>
      <MealField label={t("today:meal.ingredientName")} value={m.customName} onChangeText={m.setCustomName} maxLength={100} />
      <Text variant="small" tone="muted">{t("today:meal.customNotice")}</Text>
      <MealAction label={t("today:meal.chooseAmount")} onPress={m.addCustom} disabled={!m.customValid} />
    </MealDialog>
  </>;
}
export function IngredientPortion({ model: m }: { model: MealFlow }) {
  const { t } = m;
  const [methodOpen, setMethodOpen] = useState(false);
  if (!m.food) return null;
  const methods = [{ id: "boiled", label: t("today:meal.boiled") }, { id: "grilled", label: t("today:meal.grilled") }, { id: "steamed", label: t("today:meal.steamed") }, { id: "raw", label: t("today:meal.raw") }, { id: "other", label: t("today:meal.other") }, { id: "fried", label: t("today:meal.fried") }, { id: "baked", label: t("today:meal.baked") }, { id: "unknown", label: t("today:meal.unknownMethod") }] as const;
  return <>
    <Text variant="page-title">{m.food.name}</Text>
    <Text variant="small" tone="muted">{m.food.source.providerSlug === "user-entered" ? t("today:meal.customFood") : m.food.source.attributionText}</Text>
    <MealCard>
      <Text variant="body">{t("today:meal.howMuch")}</Text>
      <View className="flex-row flex-wrap items-end gap-md">
        <View className="min-w-0 flex-1 basis-1/3">
          <MealField label={t("today:meal.amount")} value={m.amount} onChangeText={m.setAmount} keyboardType="decimal-pad" />
        </View>
        <View className="min-w-0 flex-1 basis-1/2 gap-xs">
          <Text variant="caption" tone="muted">{t("today:meal.unit")}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("today:meal.unit")} className="min-h-input flex-row rounded-md border border-border p-xs">
            {([...((m.food.basisUnit === "g" || m.food.densityGPerMl !== null) ? ["g"] as const : []), ...((m.food.basisUnit === "ml" || m.food.densityGPerMl !== null) ? ["ml"] as const : []), ...(m.definition ? ["serving"] as const : [])]).map(unit => <Pressable key={unit}
              accessibilityRole="radio" accessibilityLabel={unit === "serving" && m.definition ? m.definition.label : t(unit === "g" ? "today:meal.grams" : unit === "ml" ? "today:meal.millilitres" : "today:meal.serving")}
              accessibilityState={{ checked: m.unit === unit }} onPress={() => m.changeUnit(unit)}
              className={`min-h-touch-compact min-w-0 flex-1 items-center justify-center rounded-sm px-xs py-sm ${m.unit === unit ? "bg-surface-muted" : "bg-surface"}`}>
              <Text variant="caption" constrained weight={m.unit === unit ? "semibold" : "regular"}>{unit === "serving" && m.definition ? m.definition.label : t(unit === "g" ? "today:meal.grams" : unit === "ml" ? "today:meal.millilitres" : "today:meal.serving")}</Text>
            </Pressable>)}
          </View>
        </View>
      </View>
      {m.unit === "serving" && m.food.portions.length > 1 ? <View className="gap-sm">
        <Text variant="caption" tone="muted">{t("today:meal.portionSize")}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={t("today:meal.portionSize")} className="flex-row flex-wrap gap-sm">
          {m.food.portions.map(row => {
            const selected = m.definition?.id === row.id;
            return <Pressable key={row.id} accessibilityRole="radio" accessibilityLabel={row.label} accessibilityState={{ checked: selected }} onPress={() => m.chooseDefinition(row.id)}
              className={`min-h-touch min-w-touch flex-1 basis-1/4 items-center justify-center gap-xs rounded-md border px-md py-sm ${selected ? "border-primary bg-surface-muted" : "border-border bg-surface"}`}>
              <Text variant="small" weight="semibold" tone={selected ? "primary" : "default"}>{row.label}</Text>
              {row.grams !== null ? <Text variant="caption" tone="muted">{t("today:meal.gramsValue", { value: formatNumber(Number(row.grams), { maximumFractionDigits: 2 }) })}</Text> : null}
            </Pressable>;
          })}
        </View>
      </View> : null}
      {!m.portionValid ? <Text variant="small" tone="danger">{t("today:meal.portionInvalid")}</Text> : m.grams !== null ? <Text variant="caption" tone="muted">{t("today:meal.totalWeight", { value: formatNumber(m.grams, { maximumFractionDigits: 2 }) })}</Text> : null}
      {m.unit === "serving" && m.food.portions.length === 1 && m.definition?.grams ? <Text variant="caption" tone="muted">{t("today:meal.servingWeight", { value: m.definition.grams, label: m.definition.label })}</Text> : null}
      <View className="flex-row items-center gap-sm border-t border-border pt-md">
        <View className="min-w-0 flex-1 gap-xs">
          <Text variant="body" weight="semibold">{t("today:meal.cookingMethod")}</Text>
          <Text variant="caption" tone="muted">{methods.find(method => method.id === m.method)?.label ?? m.method}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("today:meal.changeCookingMethod")} onPress={() => setMethodOpen(true)} className="min-h-touch-compact min-w-touch-compact items-end justify-center">
          <Text variant="small" tone="primary">{t("today:meal.change")}</Text>
        </Pressable>
      </View>
    </MealCard>
    <Text variant="section-title">{t("today:meal.forPortion")}</Text>
    <MealCard>
      {m.portionLoading ? <ActivityIndicator accessibilityLabel={t("today:meal.loading")} /> : null}
      {m.portionError ? <Text variant="small" tone="danger">{t("today:meal.previewError")}</Text> : null}
      {m.portionTotals?.known ? (["carbs", "protein", "fat"] as const).map(nutrient => <View key={nutrient} className="gap-xs py-xs">
        <Text variant="body" weight="semibold">{{ carbs: t("today:meal.carbs"), protein: t("today:meal.protein"), fat: t("today:meal.fat") }[nutrient]}</Text>
        <Text variant="caption" tone="muted">{t("today:meal.gramsValue", { value: formatNumber(Number(m.portionTotals![nutrient]), { maximumFractionDigits: 1 }) })}</Text>
      </View>) : <Text variant="body" tone="muted">{t("today:meal.nutrientsUnavailable")}</Text>}
    </MealCard>
    {m.isMockMode ? <Text variant="caption" tone="muted">{t("today:meal.fixtureNotice")}</Text> : null}
    <Text variant="small" tone="muted">{t("today:meal.editLater")}</Text>
    <MealAction label={m.ingredientId ? t("today:meal.updateIngredient") : t("today:meal.addToMeal")} onPress={m.addPortion} disabled={!m.portionValid} />
    <MealAction secondary label={t("today:meal.backToIngredients")} onPress={m.back} />
    <MealDialog title={t("today:meal.cookingMethod")} open={methodOpen} close={() => { m.cancelPreparation(); setMethodOpen(false); }}>
      {m.preparationMethod ? <>
        <Text variant="title">{methods.find(method => method.id === m.preparationMethod)?.label}</Text>
        <Text variant="body">{t("today:meal.choosePreparedFood")}</Text>
        <Text variant="small" tone="muted">{t("today:meal.preparedWeightNotice")}</Text>
        <MealField label={t("today:meal.preparedFoodSearch")} value={m.preparationQuery} onChangeText={m.setPreparationQuery} autoCorrect={false} />
        {m.preparationLoading ? <ActivityIndicator accessibilityLabel={t("today:meal.loading")} /> : null}
        {m.preparationError ? <MealAction secondary label={t("today:meal.retry")} onPress={() => { void m.retryPreparation(); }} /> : null}
        {!m.preparationLoading && !m.preparationError && !m.preparedFoods.length ? <Text variant="small" tone="muted">{t("today:meal.noPreparedFoods")}</Text> : null}
        {m.preparedFoods.map(food => <Pressable key={food.id} accessibilityRole="button" accessibilityLabel={t("today:meal.selectPreparedFood", { name: food.name })}
          disabled={!m.portionValid || m.grams === null || (food.basisUnit === "ml" && food.densityGPerMl === null)} onPress={() => { if (m.selectPreparedFood(food)) setMethodOpen(false); }} className="min-h-touch justify-center gap-xs rounded-md border border-border bg-surface px-lg py-sm">
          <Text variant="body" weight="semibold">{food.name}</Text>
          <Text variant="caption" tone="muted">{food.source.attributionText}</Text>
        </Pressable>)}
        {m.partialPreparedFoods ? <Text variant="small" tone="muted">{t("today:meal.partialFoods")}</Text> : null}
        {!m.portionValid || m.grams === null ? <Text variant="small" tone="muted">{t("today:meal.preparedAmountRequired")}</Text> : null}
        {m.morePreparedFoods ? <MealAction secondary label={t("today:meal.loadMore")} onPress={() => { void m.loadMorePreparedFoods(); }} disabled={m.preparationLoading} /> : null}
        <MealAction secondary label={t("today:meal.back")} onPress={m.cancelPreparation} />
      </> : methods.map(method => <Pressable key={method.id} accessibilityRole="radio" accessibilityLabel={method.label}
        accessibilityState={{ checked: m.method === method.id }} onPress={() => { if (m.beginPreparation(method.id)) setMethodOpen(false); }}
        className={`min-h-touch justify-center rounded-md border px-lg py-sm ${m.method === method.id ? "border-primary bg-surface-muted" : "border-border bg-surface"}`}>
        <Text variant="body" tone={m.method === method.id ? "primary" : "default"}>{method.label}</Text>
      </Pressable>)}
    </MealDialog>
  </>;
}
