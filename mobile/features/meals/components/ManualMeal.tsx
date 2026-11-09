import { ActivityIndicator, Pressable, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { colors } from "../../../constants/tokens";
import { formatNumber } from "../../../src/i18n/format";
import { IngredientRows, MealAction, MealCard, MealChip, MealDialog, MealField } from "./MealUI";
import type { MealFlow } from "../hooks/useMealFlow";

export function ManualMeal({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <>
    <MealField label={t("today:meal.searchLabel")} placeholder={t("today:meal.searchPlaceholder")} value={m.query} onChangeText={m.setQuery} autoCorrect={false} />
    <Text variant="section-title">{t("today:meal.foodResults")}</Text>
    {m.searchLoading ? <ActivityIndicator color={colors.primary} accessibilityLabel={t("today:meal.loading")} /> : null}
    {m.error === "search" ? <MealAction secondary label={t("today:meal.retry")} onPress={m.retrySearch} /> : null}
    {!m.searchLoading && !m.results.length ? <Text variant="body" tone="muted">{t("today:meal.noResults")}</Text> : null}
    {m.results.length ? <MealCard>{m.results.map(food => <Pressable key={food.id} accessibilityRole="button" accessibilityLabel={t("today:meal.addIngredient", { name: food.name })}
      onPress={() => m.openFood(food)} className="min-h-touch flex-row items-center gap-sm border-b border-border py-sm">
      <View className="min-w-0 flex-1 gap-xs"><Text variant="body" weight="semibold">{food.name}</Text><Text variant="caption" tone="muted">{t("today:meal.choosePortion")}</Text></View>
      <Text variant="small" tone="primary">{t("today:meal.add")}</Text>
    </Pressable>)}</MealCard> : null}
    <MealAction secondary label={t("today:meal.addCustom")} onPress={() => m.setCustomOpen(true)} />
    <Text variant="caption" tone="muted">{t("today:meal.customNotice")}</Text>
    <MealCard>
      <Text variant="section-title">{t("today:meal.ingredientCount", { count: m.session.draft.ingredients.length })}</Text>
      {!m.session.draft.ingredients.length ? <Text variant="body" tone="muted">{t("today:meal.noIngredients")}</Text> : null}
      <IngredientRows ingredients={m.session.draft.ingredients} onEdit={item => m.openFood(item.food, item)} onRemove={m.removeIngredient} />
    </MealCard>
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
  if (!m.food) return null;
  const methods = [{ id: "boiled", label: t("today:meal.boiled") }, { id: "grilled", label: t("today:meal.grilled") }, { id: "steamed", label: t("today:meal.steamed") }, { id: "raw", label: t("today:meal.raw") }, { id: "other", label: t("today:meal.other") }];
  return <>
    <Text variant="page-title">{m.food.name}</Text>
    <Text variant="small" tone="muted">{m.food.custom ? t("today:meal.customFood") : t("today:meal.demoFood")}</Text>
    <MealCard>
      <Text variant="body">{t("today:meal.howMuch")}</Text>
      <MealField label={t("today:meal.amount")} value={m.amount} onChangeText={m.setAmount} keyboardType="decimal-pad" />
      <Text variant="caption" tone="muted">{t("today:meal.unit")}</Text>
      <View className="flex-row flex-wrap gap-sm">
        <MealChip label={t("today:meal.grams")} selected={m.unit === "g"} onPress={() => m.changeUnit("g")} />
        {m.food.servingGrams ? <MealChip label={t("today:meal.serving")} selected={m.unit === "serving"} onPress={() => m.changeUnit("serving")} /> : null}
      </View>
      {m.grams === null ? <Text variant="small" tone="danger">{t("today:meal.portionInvalid")}</Text> : <Text variant="caption" tone="muted">{t("today:meal.totalWeight", { value: formatNumber(m.grams, { maximumFractionDigits: 2 }) })}</Text>}
      {m.food.servingGrams ? <Text variant="caption" tone="muted">{t("today:meal.servingWeight", { value: m.food.servingGrams })}</Text> : null}
      <Text variant="label">{t("today:meal.cookingMethod")}</Text>
      <View className="flex-row flex-wrap gap-sm">{methods.map(method => <MealChip key={method.id} label={method.label} selected={m.method === method.id} onPress={() => m.setMethod(method.id)} />)}</View>
    </MealCard>
    <MealCard>
      <Text variant="section-title">{t("today:meal.forPortion")}</Text>
      <Text variant="small" tone="muted">{t("today:meal.fixtureNotice")}</Text>
      {m.portionTotals?.known ? <>
        <Text variant="body">{t("today:meal.carbsValue", { value: formatNumber(m.portionTotals.carbs, { maximumFractionDigits: 1 }) })}</Text>
        <Text variant="body">{t("today:meal.proteinValue", { value: formatNumber(m.portionTotals.protein, { maximumFractionDigits: 1 }) })}</Text>
        <Text variant="body">{t("today:meal.fatValue", { value: formatNumber(m.portionTotals.fat, { maximumFractionDigits: 1 }) })}</Text>
      </> : <Text variant="body" tone="muted">{t("today:meal.nutrientsUnavailable")}</Text>}
    </MealCard>
    <Text variant="small" tone="muted">{t("today:meal.editLater")}</Text>
    <MealAction label={m.ingredientId ? t("today:meal.updateIngredient") : t("today:meal.addToMeal")} onPress={m.addPortion} disabled={m.grams === null} />
    <MealAction secondary label={t("today:meal.cancel")} onPress={m.back} />
  </>;
}
