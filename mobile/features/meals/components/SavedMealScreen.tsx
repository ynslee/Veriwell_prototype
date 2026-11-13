import { ActivityIndicator } from "react-native";
import { useTranslation } from "react-i18next";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { Text } from "../../../components/ui/Text";
import { useAppMealBackend } from "../hooks/useAppMealBackend";
import { useSavedMeal } from "../hooks/useMeals";
import { useMealScreenActive } from "../hooks/useMealScreenActive";
import { MealFlowScreen } from "./MealScreen";
import { MealAction } from "./MealUI";

interface Props { accountId: string; mealId?: string; onExit: () => void }
export function SavedMealScreen(props: Props) {
  const active = useMealScreenActive();
  return active ? <SavedMealEntry key={`${props.accountId}:${props.mealId}`} {...props} /> : null;
}

function SavedMealEntry({ accountId, mealId, onExit }: Props) {
  const { t } = useTranslation(["meals"]);
  const backend = useAppMealBackend(accountId);
  const query = useSavedMeal(backend, mealId);
  if (query.data) return <MealFlowScreen accountId={accountId} backend={backend} initialMeal={query.data} onExit={onExit} />;
  const loading = !!backend && !!mealId && query.isPending;
  return <ScreenContainer maxWidth="form">
    {loading ? <ActivityIndicator accessibilityLabel={t("meals:history.loadingMeal")} />
      : <Text variant="body" tone="danger" accessibilityRole="alert">{t("meals:history.mealError")}</Text>}
    {!loading && backend && mealId ? <MealAction secondary label={t("meals:actions.retry")} onPress={() => { void query.refetch(); }} /> : null}
    <MealAction secondary label={t("meals:actions.back")} onPress={onExit} />
  </ScreenContainer>;
}
