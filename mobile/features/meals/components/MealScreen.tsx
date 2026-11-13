import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { ArrowLeftIcon } from "phosphor-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Container } from "../../../components/ui/Layout";
import { MealEditor } from "./MealEditor";
import { MealAction } from "./MealUI";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { Text } from "../../../components/ui/Text";
import { colors, sizing } from "../../../constants/tokens";
import { useMealScreenActive } from "../hooks/useMealScreenActive";
import { useMealFlow } from "../hooks/useMealFlow";
import { useAppMealBackend } from "../hooks/useAppMealBackend";
import type { MealBackend } from "../hooks/useMeals";
import type { Meal } from "../types";
import { LogMeal } from "./LogMeal";
import { IngredientPortion, ManualMeal } from "./ManualMeal";
import { PhotoMeal, ConfirmPhotoMeal, PhotoReview } from "./PhotoMeal";
import { MealSummary, SavedMeals } from "./MealSummary";

export function MealScreen({ accountId }: { accountId: string }) {
  const active = useMealScreenActive();
  return active ? <MealPreview key={accountId} accountId={accountId} /> : null;
}

function MealPreview({ accountId }: { accountId: string }) {
  const backend = useAppMealBackend(accountId);
  return <MealFlowScreen accountId={accountId} backend={backend} />;
}

export function MealFlowScreen({ accountId, backend, initialMeal, onExit }: { accountId: string; backend?: MealBackend; initialMeal?: Meal; onExit?: () => void }) {
  const m = useMealFlow(accountId, onExit, backend, initialMeal);
  const titles = { editor: m.session.editor?.mode === "edit" ? m.t("today:meal.editSavedTitle") : m.t("today:meal.addMealTitle"), log: m.t("today:meal.logTitle"), search: m.t("today:meal.searchTitle"), portion: m.t("today:meal.portionTitle"), photo: m.t("today:meal.photoHeader"), "photo-confirm": m.t("today:meal.confirmPhotoHeader"), analysis: m.t("today:meal.reviewPhoto"), summary: m.t("today:meal.summaryTitle"), saved: m.savedWasEdit ? m.t("today:meal.updatedTitle") : m.t("today:meal.savedTitle"), history: m.t("today:meal.history") };
  return <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
    <ScreenContainer maxWidth="form" scrollViewRef={m.scrollViewRef}>
      <View pointerEvents={m.saving ? "none" : "auto"} className="gap-lg pb-lg">
        <View className="flex-row items-center gap-sm">
          <Pressable accessibilityRole="button" accessibilityLabel={m.t("today:meal.back")} onPress={m.back} className="size-touch-compact items-center justify-center"><ArrowLeftIcon size={sizing["icon-md"]} color={colors.primary} /></Pressable>
          <Text accessibilityRole="header" variant="title" className="min-w-0 flex-1">{titles[m.step]}</Text>
        </View>
        <Text variant="caption" tone="muted">{m.isMockMode ? m.t("today:meal.demoNotice") : m.t(m.connected ? "today:meal.realModeNotice" : "today:meal.connectionRequired")}</Text>
        {m.error === "ingredient" || m.error === "custom" ? <Text variant="small" tone="danger" accessibilityRole="alert">{m.t(m.error === "ingredient" ? "today:meal.ingredientUnavailable" : "today:meal.customError")}</Text> : null}
        {m.error === "conflict" ? <><Text variant="small" tone="danger" accessibilityRole="alert">{m.t("today:meal.conflictError")}</Text><MealAction secondary label={m.t("today:meal.reloadMeal")} onPress={() => { void m.reloadEditor(); }} /></> : null}
        {m.historyError ? <><Text variant="small" tone="danger">{m.t("today:meal.historyError")}</Text><MealAction secondary label={m.t("today:meal.retry")} onPress={() => { void m.retryHistory(); }} /></> : null}
        {m.saving ? <Text variant="small" tone="muted" accessibilityLiveRegion="polite">{m.t("today:meal.savingMessage")}</Text> : null}
        {m.step === "editor" ? <MealEditor model={m} /> : null}
        {m.step === "log" ? <LogMeal model={m} /> : null}
        {m.step === "search" ? <ManualMeal model={m} /> : null}
        {m.step === "portion" ? <IngredientPortion model={m} /> : null}
        {m.step === "photo" ? <PhotoMeal model={m} /> : null}
        {m.step === "photo-confirm" ? <ConfirmPhotoMeal model={m} /> : null}
        {m.step === "analysis" ? <PhotoReview model={m} /> : null}
        {m.step === "summary" ? <MealSummary model={m} /> : null}
        {m.step === "history" || m.step === "saved" ? <SavedMeals model={m} /> : null}
      </View>
    </ScreenContainer>
    {m.step === "editor" ? <View className="border-t border-border bg-background"><SafeAreaView edges={["left", "right"]}><View className="px-screen-x py-md md:px-xxl lg:px-3xl">
      <Container maxWidth="form"><MealAction label={m.session.editor?.mode === "edit" ? m.t("today:meal.saveChanges") : m.t("today:meal.reviewMeal")}
        onPress={m.session.editor?.mode === "edit" ? m.save : m.review} disabled={m.saving || !m.metadataValid || !m.session.draft.ingredients.length || (m.session.editor?.mode === "edit" && !m.canSave)} /></Container>
    </View></SafeAreaView></View> : null}
  </KeyboardAvoidingView>;
}
