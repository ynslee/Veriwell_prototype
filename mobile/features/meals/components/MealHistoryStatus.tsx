import { ActivityIndicator } from "react-native";
import { Text } from "../../../components/ui/Text";
import { MealAction } from "./MealUI";
import type { MealFlow } from "../hooks/useMealFlow";

/** History failures belong beside the list, without interrupting meal logging. */
export function MealHistoryStatus({ model: m }: { model: MealFlow }) {
  if (m.historyLoading) return <ActivityIndicator accessibilityLabel={m.t("meals:search.loading")} />;
  return m.historyError ? <>
    <Text variant="small" tone="danger" accessibilityRole="alert">{m.t(m.historyHasData ? "meals:history.refreshError" : "meals:history.loadError")}</Text>
    <MealAction secondary label={m.t("meals:actions.retry")} onPress={() => { void m.retryHistory(); }} />
  </> : null;
}
