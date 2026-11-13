import { ActivityIndicator, View } from "react-native";
import { CameraIcon } from "phosphor-react-native";
import { Text } from "../../../components/ui/Text";
import { colors, sizing } from "../../../constants/tokens";
import { IngredientRows, MealAction, MealCard, MealField, MealDialog } from "./MealUI";
import type { MealFlow } from "../hooks/useMealFlow";
import { MealAdvanced } from "./MealSummary";

function PhotoPlaceholder({ model: m }: { model: MealFlow }) {
  return <MealCard>
      <View className="min-h-context-tile items-center justify-center gap-sm py-xl">
        <CameraIcon size={sizing["icon-hero"]} color={colors.muted} />
        <Text variant="section-title">{m.t("meals:photo.previewLabel")}</Text>
      </View>
    </MealCard>;
}
export function PhotoMeal({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <>
    <Text variant="page-title">{t("meals:photo.title")}</Text>
    <Text variant="body" tone="muted">{t("meals:photo.description")}</Text>
    <PhotoPlaceholder model={m} />
    {m.photo ? <MealAction secondary label={t("meals:photo.chooseAnotherAction")} onPress={() => m.setPhoto(null)} /> : <>
      <MealAction label={t("meals:photo.takeAction")} onPress={() => m.setPhoto("camera")} />
      <MealAction secondary label={t("meals:photo.galleryAction")} onPress={() => m.setPhoto("gallery")} />
    </>}
    <Text variant="small" tone="muted">{t("meals:photo.simulationNotice")}</Text>
    <Text variant="body" tone="muted">{t(m.replacingPhotoOnly ? "meals:photo.retake.replaceHint" : "meals:photo.nextHint")}</Text>
    {!m.replacingPhotoOnly ? <MealAction label={t("meals:photo.analyseAction")} onPress={m.preparePhotoReview} disabled={!m.photo} /> : null}
  </>;
}
export function ConfirmPhotoMeal({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <>
    <Text variant="page-title">{t("meals:photo.confirmation.title")}</Text>
    <Text variant="small" tone="primary">{t("meals:photo.confirmation.aiLabel")}</Text>
    <PhotoPlaceholder model={m} />
    <MealField label={t("meals:photo.confirmation.descriptionLabel")} value={m.photoDescription} onChangeText={m.setPhotoDescription}
      multiline maxLength={1000} editable={!m.analysing} />
    {!m.photoDescriptionValid ? <Text variant="small" tone="danger">{t("meals:photo.confirmation.required")}</Text> : null}
    <Text variant="small" tone="muted">{t("meals:photo.confirmation.editHint")}</Text>
    <Text variant="caption" tone="muted">{t("meals:photo.confirmation.exampleHint")}</Text>
    <Text variant="caption" tone="muted">{t("meals:photo.confirmation.demoNotice")}</Text>
    {m.analysing ? <View accessibilityLiveRegion="polite" className="gap-sm"><ActivityIndicator color={colors.primary} /><Text variant="body">{t("meals:photo.analysis.loading")}</Text></View> : null}
    {m.error === "analysis" ? <Text accessibilityRole="alert" variant="small" tone="danger">{t("meals:photo.analysis.error")}</Text> : null}
    <MealAction label={m.error === "analysis" ? t("meals:actions.retry") : t("meals:photo.confirmation.action")}
      onPress={() => { void m.analyse(); }} disabled={!m.photoDescriptionValid || m.analysing} />
    <MealAction secondary label={t("meals:photo.retakeAction")} onPress={m.requestRetakePhoto} />
    <RetakePhotoDialog model={m} />
  </>;
}
export function PhotoReview({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <>
    <Text variant="page-title">{t("meals:photo.analysis.title")}</Text>
    <Text variant="body" tone="primary">{t("meals:photo.analysis.notice")}</Text>
    <Text variant="small" tone="muted">{m.confirmedPhotoDescription}</Text>
    <MealCard>
      <Text variant="section-title">{t("meals:photo.analysis.count", { count: m.suggestions.length })}</Text>
      <IngredientRows ingredients={m.suggestions} onEdit={m.openIngredient} onRemove={id => m.setSuggestions(items => items.filter(item => item.id !== id))} />
      {!m.suggestions.length ? <Text variant="body" tone="muted">{t("meals:photo.analysis.empty")}</Text> : null}
    </MealCard>
    <MealAction secondary label={t("meals:photo.analysis.addMissing")} onPress={() => m.acceptPhoto("search")} />
    <MealAdvanced model={m} />
    <MealAction label={t("meals:actions.review")} disabled={!m.suggestions.length && !m.session.draft.ingredients.length} onPress={() => m.acceptPhoto("summary")} />
    <MealAction secondary label={t("meals:photo.retakeAction")} onPress={m.requestRetakePhoto} />
    <RetakePhotoDialog model={m} />
  </>;
}

function RetakePhotoDialog({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <MealDialog title={t("meals:photo.retakeAction")} open={m.retakeOpen} close={m.closeRetake} closeLabel={t("meals:history.delete.cancel")}>
    <Text variant="body">{t("meals:photo.retake.choiceHint")}</Text>
    <MealAction label={t("meals:photo.retake.reanalyseAction")} onPress={() => m.retakePhoto(true)} />
    <MealAction secondary label={t("meals:photo.retake.replaceAction")} onPress={() => m.retakePhoto(false)} />
  </MealDialog>;
}
