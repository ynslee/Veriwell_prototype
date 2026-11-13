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
        <Text variant="section-title">{m.t("today:meal.yourPhoto")}</Text>
      </View>
    </MealCard>;
}
export function PhotoMeal({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <>
    <Text variant="page-title">{t("today:meal.photoTitle")}</Text>
    <Text variant="body" tone="muted">{t("today:meal.photoDescription")}</Text>
    <PhotoPlaceholder model={m} />
    {m.photo ? <MealAction secondary label={t("today:meal.chooseAnotherPhoto")} onPress={() => m.setPhoto(null)} /> : <>
      <MealAction label={t("today:meal.takePhoto")} onPress={() => m.setPhoto("camera")} />
      <MealAction secondary label={t("today:meal.chooseGallery")} onPress={() => m.setPhoto("gallery")} />
    </>}
    <Text variant="small" tone="muted">{t("today:meal.photoSimulation")}</Text>
    <Text variant="body" tone="muted">{t(m.replacingPhotoOnly ? "today:meal.retakeOnlyHint" : "today:meal.photoNextHint")}</Text>
    {!m.replacingPhotoOnly ? <MealAction label={t("today:meal.analyse")} onPress={m.preparePhotoReview} disabled={!m.photo} /> : null}
  </>;
}
export function ConfirmPhotoMeal({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <>
    <Text variant="page-title">{t("today:meal.confirmPhotoTitle")}</Text>
    <Text variant="small" tone="primary">{t("today:meal.aiDescriptionLabel")}</Text>
    <PhotoPlaceholder model={m} />
    <MealField label={t("today:meal.mealDescription")} value={m.photoDescription} onChangeText={m.setPhotoDescription}
      multiline maxLength={1000} editable={!m.analysing} />
    {!m.photoDescriptionValid ? <Text variant="small" tone="danger">{t("today:meal.photoDescriptionRequired")}</Text> : null}
    <Text variant="small" tone="muted">{t("today:meal.descriptionEditHint")}</Text>
    <Text variant="caption" tone="muted">{t("today:meal.descriptionExample")}</Text>
    <Text variant="caption" tone="muted">{t("today:meal.descriptionDemoNotice")}</Text>
    {m.analysing ? <View accessibilityLiveRegion="polite" className="gap-sm"><ActivityIndicator color={colors.primary} /><Text variant="body">{t("today:meal.analysing")}</Text></View> : null}
    {m.error === "analysis" ? <Text accessibilityRole="alert" variant="small" tone="danger">{t("today:meal.analysisError")}</Text> : null}
    <MealAction label={m.error === "analysis" ? t("today:meal.retry") : t("today:meal.confirmAndAnalyse")}
      onPress={() => { void m.analyse(); }} disabled={!m.photoDescriptionValid || m.analysing} />
    <MealAction secondary label={t("today:meal.retake")} onPress={m.requestRetakePhoto} />
    <RetakePhotoDialog model={m} />
  </>;
}
export function PhotoReview({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <>
    <Text variant="page-title">{t("today:meal.checkFound")}</Text>
    <Text variant="body" tone="primary">{t("today:meal.analysisNotice")}</Text>
    <Text variant="small" tone="muted">{m.confirmedPhotoDescription}</Text>
    <MealCard>
      <Text variant="section-title">{t("today:meal.suggestionCount", { count: m.suggestions.length })}</Text>
      <IngredientRows ingredients={m.suggestions} onEdit={m.openIngredient} onRemove={id => m.setSuggestions(items => items.filter(item => item.id !== id))} />
      {!m.suggestions.length ? <Text variant="body" tone="muted">{t("today:meal.noSuggestions")}</Text> : null}
    </MealCard>
    <MealAction secondary label={t("today:meal.addMissing")} onPress={() => m.acceptPhoto("search")} />
    <MealAdvanced model={m} />
    <MealAction label={t("today:meal.reviewMeal")} disabled={!m.suggestions.length && !m.session.draft.ingredients.length} onPress={() => m.acceptPhoto("summary")} />
    <MealAction secondary label={t("today:meal.retake")} onPress={m.requestRetakePhoto} />
    <RetakePhotoDialog model={m} />
  </>;
}

function RetakePhotoDialog({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <MealDialog title={t("today:meal.retake")} open={m.retakeOpen} close={m.closeRetake} closeLabel={t("today:meal.cancelDelete")}>
    <Text variant="body">{t("today:meal.retakeChoiceHint")}</Text>
    <MealAction label={t("today:meal.retakeAndAnalyse")} onPress={() => m.retakePhoto(true)} />
    <MealAction secondary label={t("today:meal.retakeOnly")} onPress={() => m.retakePhoto(false)} />
  </MealDialog>;
}
