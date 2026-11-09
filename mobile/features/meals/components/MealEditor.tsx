import { Text } from "../../../components/ui/Text";
import type { MealFlow } from "../hooks/useMealFlow";
import { MealDetails } from "./LogMeal";
import { MealAdvanced } from "./MealSummary";
import { IngredientRows, MealAction, MealCard, MealField } from "./MealUI";

/** One editor for updating an existing record or adjusting a new copy. */
export function MealEditor({ model: m }: { model: MealFlow }) {
  const { t } = m;
  const editing = m.session.editor?.mode === "edit";
  return <>
    <Text variant="small" tone="muted">{editing ? t("today:meal.editDescription") : t("today:meal.reuseDescription")}</Text>
    <MealDetails model={m} hint={editing ? t("today:meal.editDraftHint") : t("today:meal.reuseDraftHint")} />
    <MealCard>
      <Text variant="section-title">{t("today:meal.editorIngredients", { count: m.session.draft.ingredients.length })}</Text>
      {!m.session.draft.ingredients.length ? <Text variant="small" tone="muted">{t("today:meal.noIngredients")}</Text> : null}
      <IngredientRows ingredients={m.session.draft.ingredients} onEdit={item => m.openFood(item.food, item)} onRemove={m.removeIngredient} />
    </MealCard>
    <MealAction secondary label={t("today:meal.addIngredientAction")} onPress={() => m.go("search")} />
    <MealCard>
      <MealField label={t("today:meal.notes")} value={m.session.draft.notes} multiline maxLength={1000}
        placeholder={t("today:meal.notesPlaceholder")} onChangeText={notes => m.updateDraft({ notes })} />
    </MealCard>
    <MealAdvanced model={m} />
    {m.error === "save" ? <Text variant="small" tone="danger" accessibilityRole="alert">{t("today:meal.saveError")}</Text> : null}
  </>;
}
