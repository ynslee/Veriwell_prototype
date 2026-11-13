/** Compile only: unfinished editor state requires confirmation before API writes. */
import type { Food, MealDraft } from "../features/meals";
import type * as Editor from "../features/meals/editorTypes";
import type { MealDataService } from "../features/meals/services/mealService.types";

export function checkMealBoundaries(service: MealDataService, food: Food, draft: MealDraft, editor: Editor.MealDraft) {
  service.save(draft, "confirmed-payload-key");
  // @ts-expect-error Raw editor state lacks confirmed source and portion inputs.
  service.save(editor, "unconfirmed-payload-key");
  // @ts-expect-error Catalogue foods no longer expose flattened demo macros.
  const flattenedCarbs: number = food.carbs;
  // @ts-expect-error Symptom labels in the editor must be mapped to API observations.
  const symptoms: MealDraft["symptoms"] = editor.symptoms;
  return { flattenedCarbs, symptoms };
}
