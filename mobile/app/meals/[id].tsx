import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "../../features/auth";
import { SavedMealScreen } from "../../features/meals/components/SavedMealScreen";

export default function SavedMealRoute() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const { profile } = useAuth();
  const mealId = Array.isArray(id) ? id[0] : id;
  return <SavedMealScreen accountId={profile?.id ?? "demo"} mealId={mealId} onExit={() => router.back()} />;
}
