import { TodayScreen } from "../../features/today/components/TodayScreen";
import { useLocalSearchParams } from "expo-router";
import { useAuth } from "../../features/auth";
import { MealScreen } from "../../features/meals/components/MealScreen";

export default function TodayRoute() {
  const { area } = useLocalSearchParams<{ area?: string }>();
  const { profile } = useAuth();
  if (area === "meal") return <MealScreen key={profile?.id ?? "demo"} accountId={profile?.id ?? "demo"} />;
  return <TodayScreen />;
}
