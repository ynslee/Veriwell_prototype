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
    {m.searchLoading ? <ActivityIndicator color={colors.primary} accessibilityLabel={t("today:meal.loading")} /> : null}
    {m.error === "search" ? <MealAction secondary label={t("today:meal.retry")} onPress={m.retrySearch} /> : null}
    {!m.searchLoading && !m.results.length ? <Text variant="body" tone="muted">{t("today:meal.noResults")}</Text> : null}
    {m.results.length ? <View className="gap-sm rounded-xl border border-border bg-surface p-lg">{m.results.map((food, index) => <Pressable key={food.id} accessibilityRole="button" accessibilityLabel={t("today:meal.addIngredient", { name: food.name })}
      onPress={() => m.openFood(food)} className={`min-h-touch flex-row items-center gap-sm py-sm ${index < m.results.length - 1 ? "border-b border-border" : ""}`}>
      <View className="min-w-0 flex-1 gap-xs"><Text variant="body" weight="semibold">{food.name}</Text><Text variant="caption" tone="muted">{t("today:meal.choosePortion")}</Text></View>
      <Text variant="small" tone="primary">{t("today:meal.add")}</Text>
    </Pressable>)}</View> : null}
    <Text variant="body" weight="semibold">{t("today:meal.cannotFindIngredient")}</Text>
    <MealAction secondary label={t("today:meal.addCustom")} onPress={() => m.setCustomOpen(true)} />
    <Text variant="caption" tone="muted">{t("today:meal.customNotice")}</Text>
    <MealCard>
      <Text variant="section-title">{t("today:meal.ingredientCount", { count: m.session.draft.ingredients.length })}</Text>
      {!m.session.draft.ingredients.length ? <Text variant="body" tone="muted">{t("today:meal.noIngredients")}</Text> : null}
      <IngredientRows ingredients={m.session.draft.ingredients} onEdit={item => m.openFood(item.food, item)} onRemove={m.removeIngredient} />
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
  const methods = [{ id: "boiled", label: t("today:meal.boiled") }, { id: "grilled", label: t("today:meal.grilled") }, { id: "steamed", label: t("today:meal.steamed") }, { id: "raw", label: t("today:meal.raw") }, { id: "other", label: t("today:meal.other") }];
  return <>
    <Text variant="page-title">{m.food.name}</Text>
    <Text variant="small" tone="muted">{m.food.custom ? t("today:meal.customFood") : t("today:meal.demoFood")}</Text>
    <MealCard>
      <Text variant="body">{t("today:meal.howMuch")}</Text>
      <View className="flex-row flex-wrap items-end gap-md">
        <View className="min-w-0 flex-1 basis-1/3">
          <MealField label={t("today:meal.amount")} value={m.amount} onChangeText={m.setAmount} keyboardType="decimal-pad" />
        </View>
        <View className="min-w-0 flex-1 basis-1/2 gap-xs">
          <Text variant="caption" tone="muted">{t("today:meal.unit")}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("today:meal.unit")} className="min-h-input flex-row rounded-md border border-border p-xs">
            {(["g", ...(m.food.servingGrams ? ["serving"] as const : [])] as const).map(unit => <Pressable key={unit}
              accessibilityRole="radio" accessibilityLabel={t(unit === "g" ? "today:meal.grams" : "today:meal.serving")}
              accessibilityState={{ checked: m.unit === unit }} onPress={() => m.changeUnit(unit)}
              className={`min-h-touch-compact min-w-0 flex-1 items-center justify-center rounded-sm px-xs py-sm ${m.unit === unit ? "bg-surface-muted" : "bg-surface"}`}>
              <Text variant="caption" constrained weight={m.unit === unit ? "semibold" : "regular"}>{t(unit === "g" ? "today:meal.grams" : "today:meal.serving")}</Text>
            </Pressable>)}
          </View>
        </View>
      </View>
      {m.grams === null ? <Text variant="small" tone="danger">{t("today:meal.portionInvalid")}</Text> : <Text variant="caption" tone="muted">{t("today:meal.totalWeight", { value: formatNumber(m.grams, { maximumFractionDigits: 2 }) })}</Text>}
      {m.food.servingGrams ? <Text variant="caption" tone="muted">{t("today:meal.servingWeight", { value: m.food.servingGrams })}</Text> : null}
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
      {m.portionTotals?.known ? (["carbs", "protein", "fat"] as const).map(nutrient => <View key={nutrient} className="gap-xs py-xs">
        <Text variant="body" weight="semibold">{{ carbs: t("today:meal.carbs"), protein: t("today:meal.protein"), fat: t("today:meal.fat") }[nutrient]}</Text>
        <Text variant="caption" tone="muted">{t("today:meal.gramsValue", { value: formatNumber(m.portionTotals![nutrient], { maximumFractionDigits: 1 }) })}</Text>
      </View>) : <Text variant="body" tone="muted">{t("today:meal.nutrientsUnavailable")}</Text>}
    </MealCard>
    <Text variant="caption" tone="muted">{t("today:meal.fixtureNotice")}</Text>
    <Text variant="small" tone="muted">{t("today:meal.editLater")}</Text>
    <MealAction label={m.ingredientId ? t("today:meal.updateIngredient") : t("today:meal.addToMeal")} onPress={m.addPortion} disabled={m.grams === null} />
    <MealAction secondary label={t("today:meal.backToIngredients")} onPress={m.back} />
    <MealDialog title={t("today:meal.cookingMethod")} open={methodOpen} close={() => setMethodOpen(false)}>
      {methods.map(method => <Pressable key={method.id} accessibilityRole="radio" accessibilityLabel={method.label}
        accessibilityState={{ checked: m.method === method.id }} onPress={() => { m.setMethod(method.id); setMethodOpen(false); }}
        className={`min-h-touch justify-center rounded-md border px-lg py-sm ${m.method === method.id ? "border-primary bg-surface-muted" : "border-border bg-surface"}`}>
        <Text variant="body" tone={m.method === method.id ? "primary" : "default"}>{method.label}</Text>
      </Pressable>)}
    </MealDialog>
  </>;
}
