import { ActivityIndicator, View } from "react-native";
import { CameraIcon, ImageIcon } from "phosphor-react-native";
import { Text } from "../../../components/ui/Text";
import { colors, sizing } from "../../../constants/tokens";
import { IngredientRows, MealAction, MealCard } from "./MealUI";
import type { MealFlow } from "../hooks/useMealFlow";

export function PhotoMeal({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <>
    <Text variant="page-title">{t("today:meal.photoTitle")}</Text>
    <Text variant="body" tone="muted">{t("today:meal.photoDescription")}</Text>
    <MealCard>
      <View className="min-h-context-tile items-center justify-center gap-sm py-xl">
        {m.photo === "camera" ? <CameraIcon size={sizing["icon-hero"]} color={colors.muted} /> : <ImageIcon size={sizing["icon-hero"]} color={colors.muted} />}
        <Text variant="section-title">{m.photo ? t("today:meal.sampleSelected") : t("today:meal.yourPhoto")}</Text>
        <Text variant="small" tone="muted">{t("today:meal.photoSimulation")}</Text>
      </View>
    </MealCard>
    <MealAction label={t("today:meal.takePhoto")} disabled={m.analysing} onPress={() => m.setPhoto("camera")} />
    <MealAction secondary label={t("today:meal.chooseGallery")} disabled={m.analysing} onPress={() => m.setPhoto("gallery")} />
    <MealCard><Text variant="section-title">{t("today:meal.inControl")}</Text><Text variant="small" tone="muted">{t("today:meal.noUpload")}</Text></MealCard>
    {m.analysing ? <View accessibilityLiveRegion="polite" className="gap-sm"><ActivityIndicator color={colors.primary} /><Text variant="body">{t("today:meal.analysing")}</Text></View> : null}
    {m.error === "analysis" ? <Text accessibilityRole="alert" variant="small" tone="danger">{t("today:meal.analysisError")}</Text> : null}
    <MealAction label={m.error === "analysis" ? t("today:meal.retry") : t("today:meal.analyse")}
      onPress={() => { void m.analyse(); }} disabled={!m.photo || m.analysing} />
    <MealAction secondary label={t("today:meal.tryFailure")} onPress={() => { void m.analyse(true); }} disabled={!m.photo || m.analysing} />
  </>;
}
export function PhotoReview({ model: m }: { model: MealFlow }) {
  const { t } = m;
  return <>
    <Text variant="page-title">{t("today:meal.checkFound")}</Text>
    <Text variant="body" tone="primary">{t("today:meal.analysisNotice")}</Text>
    <MealCard>
      <Text variant="section-title">{t("today:meal.suggestionCount", { count: m.suggestions.length })}</Text>
      <IngredientRows ingredients={m.suggestions} onEdit={item => m.openFood(item.food, item)} onRemove={id => m.setSuggestions(items => items.filter(item => item.id !== id))} />
      {!m.suggestions.length ? <Text variant="body" tone="muted">{t("today:meal.noSuggestions")}</Text> : null}
    </MealCard>
    <MealAction secondary label={t("today:meal.addMissing")} onPress={() => m.acceptPhoto("search")} />
    <MealAction label={t("today:meal.reviewMeal")} disabled={!m.suggestions.length && !m.session.draft.ingredients.length} onPress={() => m.acceptPhoto("summary")} />
    <MealAction secondary label={t("today:meal.retake")} onPress={m.back} />
  </>;
}
