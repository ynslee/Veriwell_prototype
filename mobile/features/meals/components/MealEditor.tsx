import { Text } from "../../../components/ui/Text";
import type { MealFlow } from "../hooks/useMealFlow";
import { MealDetails } from "./LogMeal";
import { MealAdvanced } from "./MealSummary";
import { IngredientRows, MealAction, MealCard, MealField } from "./MealUI";
import { MealImageEditor } from "./MealImageEditor";

/** One editor for updating an existing record or adjusting a new copy. */
export function MealEditor({ model: m }: { model: MealFlow }) {
  const { t } = m;
  const editing = m.session.editor?.mode === "edit";
  return <>
    <Text variant="small" tone="muted">{editing ? t("meals:editor.editDescription") : t("meals:editor.reuseDescription")}</Text>
    <MealDetails model={m} hint={editing ? t("meals:editor.editHint") : t("meals:editor.reuseHint")} />
    <MealImageEditor model={m} />
    <MealCard>
      <Text variant="section-title">{t("meals:ingredients.editorCount", { count: m.session.draft.ingredients.length })}</Text>
      {!m.session.draft.ingredients.length ? <Text variant="small" tone="muted">{t("meals:ingredients.empty")}</Text> : null}
      <IngredientRows ingredients={m.session.draft.ingredients} onEdit={m.openIngredient} onRemove={m.removeIngredient} />
    </MealCard>
    <MealAction secondary label={t("meals:ingredients.addAction")} onPress={() => m.go("search")} />
    <MealCard>
      <MealField label={t("meals:form.notes.label")} value={m.session.draft.notes} multiline maxLength={1000}
        placeholder={t("meals:form.notes.placeholder")} onChangeText={notes => m.updateDraft({ notes })} />
    </MealCard>
    <MealAdvanced model={m} />
    {m.error === "save" ? <Text variant="small" tone="danger" accessibilityRole="alert">{t("meals:errors.save")}</Text> : null}
  </>;
}
