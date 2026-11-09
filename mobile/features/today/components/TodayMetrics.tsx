import { useTranslation } from "react-i18next";
import { Grid } from "../../../components/ui/Layout";
import { colors } from "../../../constants/theme";
import { formatNumber } from "../../../src/i18n/format";
import type { TodaySummary, TodayWidgetId } from "../types";
import { DashboardMetricTile } from "./DashboardMetricTile";

/** Stable identifiers and one registry; user-selected visibility/order can be supplied later. */
export const defaultTodayWidgetIds: readonly TodayWidgetId[] = ["readings_in_range", "activity", "insulin_intake", "carbohydrate_intake"];
interface Props { summary?: TodaySummary; widgetIds?: readonly TodayWidgetId[] }
export function TodayMetrics({ summary, widgetIds = defaultTodayWidgetIds }: Props) {
  const { t } = useTranslation(["today"]);
  const range = summary?.widgets.readings_in_range;
  const carbs = summary?.widgets.carbohydrate_intake;
  const knownCarbs = carbs && carbs.completeness !== "unavailable";
  const amount = knownCarbs ? formatNumber(Number(carbs.totalGrams ?? carbs.knownGrams), { maximumFractionDigits: 1 }) : "—";
  const carbCaption = !carbs ? t("today:metrics.unavailable") : carbs.dailyUpperLimitGrams
    ? t("today:metrics.carbLimit", { limit: formatNumber(Number(carbs.dailyUpperLimitGrams)) })
    : t("today:metrics.carbLimitUnset");
  const registry = {
    readings_in_range: { accentColor: colors.accent, label: t("today:metrics.readingsLabel"),
      caption: range?.status === "available" ? t("today:metrics.readingCount", { matched: range.inRangeCount ?? 0, total: range.readingCount }) : t("today:metrics.unavailable"),
      value: range?.percent == null ? "—" : formatNumber(Number(range.percent) / 100, { style: "percent", maximumFractionDigits: 0 }),
      progress: range?.percent == null ? null : Number(range.percent) / 100 },
    activity: { accentColor: colors.primary, label: t("today:metrics.stepsLabel"), caption: t("today:metrics.activityUnavailable"), value: "—", progress: null },
    insulin_intake: { accentColor: colors.purple, label: t("today:metrics.insulinIntakeLabel"), caption: t("today:metrics.insulinUnavailable"), value: "—", progress: null },
    carbohydrate_intake: { accentColor: colors.orange, label: t("today:metrics.carbsLabel"), unit: "g",
      caption: carbs?.completeness !== "complete" && carbs ? `${carbCaption} · ${t("today:metrics.carbsPartial")}` : carbs?.estimated ? `${carbCaption} · ${t("today:metrics.carbsEstimated")}` : carbCaption,
      value: carbs?.completeness === "partial" ? `≥ ${amount}` : amount,
      progress: carbs?.percent == null ? null : Number(carbs.percent) / 100 }
  };
  return <Grid cols={{ base: 2, lg: 4 }} gap="md" className="mb-md">
    {widgetIds.map(id => <DashboardMetricTile key={id} {...registry[id]} />)}
  </Grid>;
}
