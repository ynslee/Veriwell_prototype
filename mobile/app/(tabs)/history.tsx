import { HistoryScreen } from "../../features/history/components/HistoryScreen";
import { TrendsScreen } from "../../features/trends/components/TrendsScreen";
import { useLocalSearchParams } from "expo-router";

export default function HistoryRoute() {
  const { view } = useLocalSearchParams<{ view?: string }>();
  return view === "trends" ? <TrendsScreen /> : <HistoryScreen />;
}
