import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { ArrowLeftIcon, XIcon } from "phosphor-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Container } from "../../../components/ui/Layout";
import { MealEditor } from "./MealEditor";
import { MealAction } from "./MealUI";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { Text } from "../../../components/ui/Text";
import { colors, sizing } from "../../../constants/tokens";
import { useBreakpoint } from "../../../hooks/useBreakpoint";
import { useMealScreenActive } from "../hooks/useMealScreenActive";
import { useMealFlow } from "../hooks/useMealFlow";
import { useAppMealBackend } from "../hooks/useAppMealBackend";
import type { MealBackend } from "../hooks/useMeals";
import type { Meal } from "../types";
import { LogMeal } from "./LogMeal";
import { IngredientPortion, ManualMeal } from "./ManualMeal";
import { PhotoMeal, ConfirmPhotoMeal, PhotoReview } from "./PhotoMeal";
import { MealSummary, SavedMeals } from "./MealSummary";

interface MealScreenProps { accountId: string; onExit?: () => void }
export function MealScreen(props: MealScreenProps) {
  const active = useMealScreenActive();
  return active ? <MealPreview key={props.accountId} {...props} /> : null;
}

function MealPreview({ accountId, onExit }: MealScreenProps) {
  const backend = useAppMealBackend(accountId);
  return <MealFlowScreen accountId={accountId} backend={backend} onExit={onExit} />;
}

export function MealFlowScreen({ accountId, backend, initialMeal, onExit }: { accountId: string; backend?: MealBackend; initialMeal?: Meal; onExit?: () => void }) {
  const m = useMealFlow(accountId, onExit, backend, initialMeal);
  const { isCompact } = useBreakpoint();
  const headerIconSize = isCompact ? sizing["icon-md"] : sizing["icon-lg"];
  const headerButtonClass = "size-touch-compact shrink-0 items-center justify-center md:size-touch";
  const titles = { editor: m.session.editor?.mode === "edit" ? m.t("meals:editor.editTitle") : m.t("meals:editor.addTitle"), log: m.t("meals:entry.title"), search: m.t("meals:search.title"), portion: m.t("meals:portion.title"), photo: m.t("meals:photo.header"), "photo-confirm": m.t("meals:photo.confirmation.header"), analysis: m.t("meals:photo.analysis.header"), summary: m.t("meals:summary.title"), saved: m.savedWasEdit ? m.t("meals:saved.updatedTitle") : m.t("meals:saved.title"), history: m.t("meals:history.title") };
  const isReviewingSavedMeals = m.step === "saved" || m.step === "history" || (m.step === "summary" && !!m.viewed);
  const exitLabel = isReviewingSavedMeals ? m.t("meals:actions.close") : m.t("common:actions.cancel");
  return <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
    <SafeAreaView edges={["top", "left", "right"]} className="bg-background px-screen-x pt-lg md:px-xxl lg:px-3xl">
      <Container maxWidth="form" className="flex-row items-center gap-sm">
        <Pressable testID="meal-back" accessibilityRole="button" accessibilityLabel={m.t("meals:actions.back")} onPress={m.back} disabled={m.saving}
          className={headerButtonClass}>
          <ArrowLeftIcon size={headerIconSize} color={colors.primary} />
        </Pressable>
        <Text accessibilityRole="header" variant="title" className="min-w-0 flex-1">{titles[m.step]}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={exitLabel} accessibilityHint={m.t("meals:saved.goHome")}
          onPress={m.goHome} disabled={m.saving} className={headerButtonClass}>
          <XIcon size={headerIconSize} color={colors.primary} />
        </Pressable>
      </Container>
    </SafeAreaView>
    <ScreenContainer maxWidth="form" edges={["left", "right", "bottom"]} scrollViewRef={m.scrollViewRef}>
      <View pointerEvents={m.saving ? "none" : "auto"} className="gap-lg pb-lg">
        <Text variant="caption" tone="muted">{m.isMockMode ? m.t("meals:status.demo") : m.t(m.connected ? "meals:status.connected" : "meals:status.signInRequired")}</Text>
        {m.error === "ingredient" || m.error === "custom" ? <Text variant="small" tone="danger" accessibilityRole="alert">{m.t(m.error === "ingredient" ? "meals:errors.ingredientUnavailable" : "meals:customFood.error")}</Text> : null}
        {m.error === "conflict" ? <><Text variant="small" tone="danger" accessibilityRole="alert">{m.t("meals:errors.conflict")}</Text><MealAction secondary label={m.t("meals:errors.reloadAction")} onPress={() => { void m.reloadEditor(); }} /></> : null}
        {m.saving ? <Text variant="small" tone="muted" accessibilityLiveRegion="polite">{m.t("meals:status.saving")}</Text> : null}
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
    {m.step === "editor" ? <View className="border-t border-border bg-background"><SafeAreaView edges={["left", "right", "bottom"]}><View className="px-screen-x py-md md:px-xxl lg:px-3xl">
      <Container maxWidth="form"><MealAction label={m.session.editor?.mode === "edit" ? m.t("meals:actions.saveChanges") : m.t("meals:actions.review")}
        onPress={m.session.editor?.mode === "edit" ? m.save : m.reviewEditor} disabled={m.saving || !m.nameValid || !m.session.draft.ingredients.length || (m.session.editor?.mode === "edit" && !m.connected)} /></Container>
    </View></SafeAreaView></View> : null}
  </KeyboardAvoidingView>;
}
