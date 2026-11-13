import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, View } from "react-native";
import { CaretRightIcon } from "phosphor-react-native";
import { useGlucose } from "../../glucose/hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../../glucose/hooks/useGlucoseView";
import AppIcon from "../../../components/icons/AppIcon";
import { Text } from "../../../components/ui/Text";
import { colors, shadows, sizing } from "../../../constants/tokens";
import { formatNumber } from "../../../src/i18n/format";
import type { TodayLog } from "../types";

interface Props { logs: TodayLog[]; loading?: boolean; error?: boolean; onOpenHistory: () => void }
export function TodayLogSection({ logs, loading, error, onOpenHistory }: Props) {
  const { t } = useTranslation(["today"]);
  const { preferredUnit } = useGlucose();
  const router = useGlucoseNavigation();
  const view = useGlucoseView();
  return <>
    <View className="mt-md mb-md flex-row flex-wrap items-baseline justify-between gap-sm">
      <Text variant="section-title" weight="black" className="max-w-full shrink">{t("today:log.title")}</Text>
      <Pressable accessibilityLabel={t("today:log.historyLabel")} accessibilityRole="button" onPress={onOpenHistory} className="min-h-touch-compact max-w-full justify-center py-sm">
        <Text variant="body" weight="bold" tone="primary" constrained>{t("today:log.historyButton")}</Text>
      </Pressable>
    </View>
    {loading ? <ActivityIndicator accessibilityLabel={t("today:log.loading")} /> : null}
    {error ? <Text accessibilityRole="alert" variant="small" tone="danger" className="mb-md">{t("today:log.loadError")}</Text> : null}
    <View className="overflow-hidden rounded-md border border-border bg-surface" style={cardShadow}>
      {!logs.length && !loading && !error ? <Text variant="body" tone="muted" className="p-lg">{t("today:log.empty")}</Text> : null}
      {logs.map(row => {
        const isGlucose = row.kind === "glucose";
        const value = isGlucose ? view.formatGlucose(view.convertGlucose(Number(row.value), row.unit, preferredUnit), preferredUnit) : "";
        const title = isGlucose ? `${value} ${preferredUnit}` : row.name;
        const description = isGlucose ? t("today:log.readingDescription", { time: view.formatTime(row.occurredAt), contextLabel: view.glucoseContextLabels[row.context] })
          : `${view.formatTime(row.occurredAt)} · ${row.completeness === "unavailable" ? t("today:log.carbsUnavailable") : t(row.completeness === "partial" ? "today:log.mealKnownCarbs" : "today:log.mealCarbs", { grams: formatNumber(Number(row.carbohydrateGrams ?? row.knownCarbohydrateGrams), { maximumFractionDigits: 1 }) })}`;
        const content = <>
          <View className="size-button shrink-0 items-center justify-center rounded-md bg-surface-muted"><AppIcon name={isGlucose ? "glucose" : "meal"} size={sizing["icon-md"]} color={isGlucose ? colors.danger : colors.accent} /></View>
          <View className="min-w-0 flex-1 basis-1/2 gap-xs"><Text variant="body-lg" weight="black" constrained>{title}</Text><Text variant="small" weight="semibold" tone="muted">{description}</Text></View>
        </>;
        return isGlucose ? <Pressable key={`${row.kind}:${row.id}`} accessibilityLabel={t("today:log.readingLabel", { value, unit: preferredUnit })} accessibilityRole="button" onPress={() => router.push({ pathname: "/glucose/[id]", params: { id: row.id } })} className="min-h-touch flex-row flex-wrap items-center gap-md border-b border-border px-lg py-md">{content}<CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} /></Pressable>
          : <Pressable key={`${row.kind}:${row.id}`} accessibilityLabel={t("today:log.mealLabel", { name: row.name })} accessibilityRole="button" onPress={() => router.push({ pathname: "/meals/[id]", params: { id: row.id } })} className="min-h-touch flex-row flex-wrap items-center gap-md border-b border-border px-lg py-md">{content}<CaretRightIcon size={sizing["icon-sm"]} color={colors.disabled} /></Pressable>;
      })}
    </View>
  </>;
}
const cardShadow = { boxShadow: shadows.card };
