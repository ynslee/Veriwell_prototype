import { View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { MealImages } from "../../images/components/MealImages";
import type { MealFlow } from "../hooks/useMealFlow";
import { MealAction, MealCard } from "./MealUI";

/** Shared controls for a new copy and an existing saved meal. Changes stay in the draft. */
export function MealImageEditor({ model: m }: { model: MealFlow }) {
  const { t } = m;
  const ids = m.session.draft.imageIds ?? [];
  const results = m.session.editor?.original.imageAnalysisResults ?? [];
  const outdated = results.some(result => result.status === "outdated" || !result.imageId || !ids.includes(result.imageId));
  return <MealCard>
    <Text variant="section-title">{t("meals:photo.editor.title")}</Text>
    {!ids.length ? <Text testID="meal-image-empty" variant="small" tone="muted">{t("meals:photo.editor.empty")}</Text> : null}
    {ids.map(id => <View key={id} testID={`meal-image-${id}`} className="gap-sm">
      {!m.isMockMode ? <MealImages imageIds={[id]} /> : null}
      <MealAction secondary testID={`meal-image-change-${id}`} label={t("meals:photo.editor.change")} onPress={() => m.changeImage(id)} disabled={m.saving} />
      <MealAction secondary testID={`meal-image-remove-${id}`} label={t("meals:photo.removeAction")} onPress={() => m.removeImage(id)} disabled={m.saving} />
    </View>)}
    {ids.length < 10 && !m.isMockMode ? <MealAction secondary testID="meal-image-add" label={t("meals:photo.editor.add")} onPress={() => m.changeImage(null)} disabled={m.saving} /> : null}
    <Text variant="caption" tone="muted">{t("meals:photo.editor.keepIngredients")}</Text>
    {outdated ? <Text testID="meal-image-analysis-outdated" variant="small" tone="muted">{t("meals:photo.editor.outdated")}</Text> : null}
  </MealCard>;
}
