import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { colors, sizing } from "../../../constants/tokens";
import { formatNumber } from "../../../src/i18n/format";
import { IngredientRows, MealAction, MealCard, MealDialog, MealField } from "./MealUI";
import type { MealFlow } from "../hooks/useMealFlow";
import { MealAdvanced } from "./MealSummary";

const visibleResultCount = 3;

function IngredientSearchResults({ model: m }: { model: MealFlow }) {
  const [visibleHeight, setVisibleHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [offset, setOffset] = useState(0);
  const hasOverflow = m.results.length > visibleResultCount;
  const scrollDistance = contentHeight - visibleHeight;
  const thumbHeight = scrollDistance > 0
    ? Math.min(visibleHeight, Math.max(sizing["icon-xs"], visibleHeight ** 2 / contentHeight)) : 0;
  const thumbTop = scrollDistance > 0 && visibleHeight > 0
    ? Math.min(1, Math.max(0, offset / scrollDistance)) * (visibleHeight - thumbHeight) : 0;
  const { t } = m;

  return <View className="relative overflow-hidden rounded-xl border border-border bg-surface px-lg">
    <ScrollView
      testID="ingredient-search-results"
      nestedScrollEnabled keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      scrollEnabled={hasOverflow} scrollEventThrottle={16}
      style={{ maxHeight: hasOverflow && visibleHeight ? visibleHeight : undefined }}
      onContentSizeChange={(_width, height) => setContentHeight(height)}
      onScroll={event => setOffset(event.nativeEvent.contentOffset.y)}
    >
      {m.results.map((food, index) => <Pressable key={food.id}
        accessibilityRole="button" accessibilityLabel={t("meals:ingredients.addLabel", { name: food.name })}
        onPress={() => m.openFood(food)}
        onLayout={index === visibleResultCount - 1 ? ({ nativeEvent: { layout } }) => setVisibleHeight(layout.y + layout.height) : undefined}
        className={`min-h-touch flex-row items-center gap-sm py-sm ${index < m.results.length - 1 ? "border-b border-border" : ""}`}
      >
        <View className="min-w-0 flex-1 gap-xs">
          <Text variant="body" weight="semibold">{food.name}</Text>
          <Text variant="caption" tone="muted">{t("meals:search.choosePortion")}</Text>
        </View>
        <Text variant="small" tone="primary">{t("meals:actions.add")}</Text>
      </Pressable>)}
    </ScrollView>
    {hasOverflow && thumbHeight > 0 ? <View
      testID="ingredient-results-scrollbar" pointerEvents="none" accessible={false}
      className="absolute inset-y-0 right-xs w-xs rounded-full bg-surface-muted"
    >
      <View className="w-full rounded-full bg-disabled" style={{ height: thumbHeight, marginTop: thumbTop }} />
    </View> : null}
  </View>;
}

export function ManualMeal({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <>
    <MealField inset label={t("meals:search.label")} placeholder={t("meals:search.placeholder")} value={m.query} onChangeText={m.setQuery} autoCorrect={false} />
    <Text variant="section-title">{t("meals:search.results")}</Text>
    {m.searchNeedsQuery ? <Text variant="small" tone="muted">{t("meals:search.minimum")}</Text> : null}
    {m.searchLoading ? <ActivityIndicator color={colors.primary} accessibilityLabel={t("meals:search.loading")} /> : null}
    {m.searchError ? <MealAction secondary label={t("meals:actions.retry")} onPress={m.retrySearch} /> : null}
    {!m.results.length && m.searchHasNoExactMatch ? <Text variant="body" tone="muted">{t("meals:search.empty")}</Text> : null}
    {m.results.length ? <IngredientSearchResults key={m.query} model={m} /> : null}
    {m.partialFoods ? <Text variant="small" tone="muted">{t("meals:search.partial")}</Text> : null}
    {m.moreFoods ? <MealAction secondary label={t("meals:actions.loadMore")} onPress={() => { void m.loadMoreFoods(); }} disabled={m.searchLoading} /> : null}
    {m.searchHasNoExactMatch ? <>
      <Text variant="body" weight="semibold">{t("meals:search.missingIngredient")}</Text>
      <MealAction secondary label={t("meals:customFood.add")} onPress={m.openCustom} />
      <Text variant="caption" tone="muted">{t("meals:customFood.notice")}</Text>
    </> : null}
    <MealCard>
      <Text variant="section-title">{t("meals:ingredients.count", { count: m.session.draft.ingredients.length })}</Text>
      {!m.session.draft.ingredients.length ? <Text variant="body" tone="muted">{t("meals:ingredients.empty")}</Text> : null}
      <IngredientRows ingredients={m.session.draft.ingredients} onEdit={m.openIngredient} onRemove={m.removeIngredient} />
    </MealCard>
    <MealAdvanced model={m} />
    <MealAction label={m.session.editor ? t("meals:actions.done") : t("meals:actions.review")} onPress={m.finishIngredients} disabled={!m.session.draft.ingredients.length} />
    <MealDialog title={t("meals:customFood.add")} open={m.customOpen} close={m.closeCustom}>
      <MealField label={t("meals:customFood.nameLabel")} value={m.customName} onChangeText={m.setCustomName} maxLength={Math.max(100, m.customName.length)} />
      <Text variant="small" tone="muted">{t("meals:customFood.notice")}</Text>
      <MealAction label={t("meals:customFood.choosePortion")} onPress={m.addCustom} disabled={!m.customValid} />
    </MealDialog>
  </>;
}
export function IngredientPortion({ model: m }: { model: MealFlow }) {
  const { t } = m;
  const [methodOpen, setMethodOpen] = useState(false);
  if (!m.food) return null;
  const methods = [{ id: "boiled", label: t("meals:preparation.methods.boiled") }, { id: "grilled", label: t("meals:preparation.methods.grilled") }, { id: "steamed", label: t("meals:preparation.methods.steamed") }, { id: "raw", label: t("meals:preparation.methods.raw") }, { id: "other", label: t("meals:preparation.methods.other") }, { id: "fried", label: t("meals:preparation.methods.fried") }, { id: "baked", label: t("meals:preparation.methods.baked") }, { id: "unknown", label: t("meals:preparation.methods.unknown") }] as const;
  return <>
    <Text variant="page-title">{m.food.name}</Text>
    <Text variant="small" tone="muted">{m.food.source.providerSlug === "user-entered" ? t("meals:customFood.label") : m.food.source.attributionText}</Text>
    <MealCard>
      <Text variant="body">{t("meals:portion.question")}</Text>
      <View className="flex-row flex-wrap items-end gap-md">
        <View className="min-w-0 flex-1 basis-1/3">
          <MealField label={t("meals:portion.amountLabel")} value={m.amount} onChangeText={m.setAmount} keyboardType="decimal-pad" />
        </View>
        <View className="min-w-0 flex-1 basis-1/2 gap-xs">
          <Text variant="caption" tone="muted">{t("meals:portion.unitLabel")}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("meals:portion.unitLabel")} className="min-h-input flex-row rounded-md border border-border p-xs">
            {([...((m.food.basisUnit === "g" || m.food.densityGPerMl !== null) ? ["g"] as const : []), ...((m.food.basisUnit === "ml" || m.food.densityGPerMl !== null) ? ["ml"] as const : []), ...(m.definition ? ["serving"] as const : [])]).map(unit => <Pressable key={unit}
              accessibilityRole="radio" accessibilityLabel={t(unit === "g" ? "meals:portion.units.grams" : unit === "ml" ? "meals:portion.units.millilitres" : "meals:portion.units.serving")}
              accessibilityState={{ checked: m.unit === unit }} onPress={() => m.changeUnit(unit)}
              className={`min-h-touch-compact min-w-0 flex-1 items-center justify-center rounded-sm px-xs py-sm ${m.unit === unit ? "bg-surface-muted" : "bg-surface"}`}>
              <Text variant="caption" constrained weight={m.unit === unit ? "semibold" : "regular"}>{t(unit === "g" ? "meals:portion.units.grams" : unit === "ml" ? "meals:portion.units.millilitres" : "meals:portion.units.serving")}</Text>
            </Pressable>)}
          </View>
        </View>
      </View>
      {m.unit === "serving" && m.food.portions.length > 1 ? <View className="gap-sm">
        <Text variant="caption" tone="muted">{t("meals:portion.sizeLabel")}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={t("meals:portion.sizeLabel")} className="flex-row flex-wrap gap-sm">
          {m.food.portions.map(row => {
            const selected = m.definition?.id === row.id;
            return <Pressable key={row.id} accessibilityRole="radio" accessibilityLabel={row.label} accessibilityState={{ checked: selected }} onPress={() => m.chooseDefinition(row.id)}
              className={`min-h-touch min-w-touch flex-1 basis-1/4 items-center justify-center gap-xs rounded-md border px-md py-sm ${selected ? "border-primary bg-surface-muted" : "border-border bg-surface"}`}>
              <Text variant="small" weight="semibold" tone={selected ? "primary" : "default"}>{row.label}</Text>
              {row.grams !== null ? <Text variant="caption" tone="muted">{t("meals:portion.gramsValue", { value: formatNumber(Number(row.grams), { maximumFractionDigits: 2 }) })}</Text> : null}
            </Pressable>;
          })}
        </View>
      </View> : null}
      {!m.portionValid ? <Text variant="small" tone="danger">{t("meals:portion.invalid")}</Text> : m.grams !== null ? <Text variant="caption" tone="muted">{t("meals:portion.totalWeight", { value: formatNumber(m.grams, { maximumFractionDigits: 2 }) })}</Text> : null}
      {m.unit === "serving" && m.food.portions.length === 1 && m.definition?.grams ? <Text variant="caption" tone="muted">{t("meals:portion.definitionWeight", { value: m.definition.grams, label: m.definition.label })}</Text> : null}
      <View className="flex-row items-center gap-sm border-t border-border pt-md">
        <View className="min-w-0 flex-1 gap-xs">
          <Text variant="body" weight="semibold">{t("meals:preparation.label")}</Text>
          <Text variant="caption" tone="muted">{methods.find(method => method.id === m.method)?.label ?? m.method}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("meals:preparation.changeLabel")} onPress={() => setMethodOpen(true)} className="min-h-touch-compact min-w-touch-compact items-end justify-center">
          <Text variant="small" tone="primary">{t("meals:actions.change")}</Text>
        </Pressable>
      </View>
    </MealCard>
    <Text variant="section-title">{t("meals:portion.nutritionTitle")}</Text>
    <MealCard>
      {m.portionLoading ? <ActivityIndicator accessibilityLabel={t("meals:search.loading")} /> : null}
      {m.portionError ? <Text variant="small" tone="danger">{t("meals:nutrition.previewError")}</Text> : null}
      {m.portionTotals?.known ? (["carbs", "protein", "fat"] as const).map(nutrient => <View key={nutrient} className="gap-xs py-xs">
        <Text variant="body" weight="semibold">{{ carbs: t("meals:nutrition.macros.carbs"), protein: t("meals:nutrition.macros.protein"), fat: t("meals:nutrition.macros.fat") }[nutrient]}</Text>
        <Text variant="caption" tone="muted">{t("meals:portion.gramsValue", { value: formatNumber(Number(m.portionTotals![nutrient]), { maximumFractionDigits: 1 }) })}</Text>
      </View>) : <Text variant="body" tone="muted">{t("meals:nutrition.unavailable")}</Text>}
    </MealCard>
    {m.isMockMode ? <Text variant="caption" tone="muted">{t("meals:nutrition.demoNotice")}</Text> : null}
    <Text variant="small" tone="muted">{t("meals:portion.editHint")}</Text>
    <MealAction label={m.ingredientId ? t("meals:portion.updateAction") : t("meals:portion.addAction")} onPress={m.addPortion} disabled={!m.portionValid} />
    <MealAction secondary label={t("meals:portion.backAction")} onPress={m.back} />
    <MealDialog title={t("meals:preparation.label")} open={methodOpen} close={() => { m.cancelPreparation(); setMethodOpen(false); }}>
      {m.preparationMethod ? <>
        <Text variant="title">{methods.find(method => method.id === m.preparationMethod)?.label}</Text>
        <Text variant="body">{t("meals:preparation.chooseFood")}</Text>
        <Text variant="small" tone="muted">{t("meals:preparation.weightNotice")}</Text>
        <MealField label={t("meals:preparation.searchLabel")} value={m.preparationQuery} onChangeText={m.setPreparationQuery} autoCorrect={false} />
        {m.preparationLoading ? <ActivityIndicator accessibilityLabel={t("meals:search.loading")} /> : null}
        {m.preparationError ? <MealAction secondary label={t("meals:actions.retry")} onPress={() => { void m.retryPreparation(); }} /> : null}
        {!m.preparationLoading && !m.preparationError && !m.preparedFoods.length ? <Text variant="small" tone="muted">{t("meals:preparation.empty")}</Text> : null}
        {m.preparedFoods.map(food => <Pressable key={food.id} accessibilityRole="button" accessibilityLabel={t("meals:preparation.selectLabel", { name: food.name })}
          disabled={!m.portionValid || m.grams === null || (food.basisUnit === "ml" && food.densityGPerMl === null)} onPress={() => { if (m.selectPreparedFood(food)) setMethodOpen(false); }} className="min-h-touch justify-center gap-xs rounded-md border border-border bg-surface px-lg py-sm">
          <Text variant="body" weight="semibold">{food.name}</Text>
          <Text variant="caption" tone="muted">{food.source.attributionText}</Text>
        </Pressable>)}
        {m.partialPreparedFoods ? <Text variant="small" tone="muted">{t("meals:search.partial")}</Text> : null}
        {!m.portionValid || m.grams === null ? <Text variant="small" tone="muted">{t("meals:preparation.weightRequired")}</Text> : null}
        {m.morePreparedFoods ? <MealAction secondary label={t("meals:actions.loadMore")} onPress={() => { void m.loadMorePreparedFoods(); }} disabled={m.preparationLoading} /> : null}
        <MealAction secondary label={t("meals:actions.back")} onPress={m.cancelPreparation} />
      </> : methods.map(method => <Pressable key={method.id} accessibilityRole="radio" accessibilityLabel={method.label}
        accessibilityState={{ checked: m.method === method.id }} onPress={() => { if (m.beginPreparation(method.id)) setMethodOpen(false); }}
        className={`min-h-touch justify-center rounded-md border px-lg py-sm ${m.method === method.id ? "border-primary bg-surface-muted" : "border-border bg-surface"}`}>
        <Text variant="body" tone={m.method === method.id ? "primary" : "default"}>{method.label}</Text>
      </Pressable>)}
    </MealDialog>
  </>;
}
