import { router } from "expo-router";
import { useAuth } from "../../features/auth";
import { MealScreen } from "../../features/meals/components/MealScreen";

export default function AddMealRoute() {
  const { profile } = useAuth();
  return <MealScreen accountId={profile?.id ?? "demo"} onExit={() => {
    if (router.canGoBack()) router.back();
    else router.replace("/today");
  }} />;
}
