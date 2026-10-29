import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { ArrowDownIcon, ArrowUpIcon, MinusIcon, TrendDownIcon, TrendUpIcon } from "phosphor-react-native";

import { Text } from "../../../../components/ui/Text";
import { colors, sizing } from "../../../../constants/tokens";
import type { GlucoseTrend } from "../../types";

const trendIcons = {
  soaring_high: ArrowUpIcon,
  relatively_high: TrendUpIcon,
  about_same: MinusIcon,
  relatively_low: TrendDownIcon,
  soaring_down: ArrowDownIcon
} satisfies Record<GlucoseTrend, typeof MinusIcon>;

interface GlucoseTrendSectionProps {
  options: { value: GlucoseTrend; label: string; selected: boolean }[];
  label: string;
  help: string;
  onSelect: (trend: GlucoseTrend) => void;
  onUseServerSuggestion?: () => void;
}

export function GlucoseTrendSection({ options, label, help, onSelect, onUseServerSuggestion }: GlucoseTrendSectionProps) {
  const { t } = useTranslation(["glucose"]);
  return (
    <View className="mb-lg rounded-dialog border border-border bg-surface p-lg">
      <Text accessibilityRole="header" variant="small" tone="muted" className="mb-md text-center">{t("glucose:trend.heading")}</Text>
      <View className="flex-row flex-wrap justify-center gap-xs">
        {options.map(({ value, label: optionLabel, selected }) => {
          const Icon = trendIcons[value];
          return (
            <Pressable key={value} accessibilityRole="button" accessibilityLabel={optionLabel}
              accessibilityState={{ selected }} onPress={() => onSelect(value)}
              className={`size-touch-compact items-center justify-center rounded-full border-2 ${selected ? "border-primary bg-surface-muted" : "border-surface-muted bg-surface-muted"}`}>
              <Icon size={sizing["icon-md"]} color={selected ? colors.primary : colors.textMuted} />
            </Pressable>
          );
        })}
      </View>
      <Text accessibilityLiveRegion="polite" variant="caption" tone="muted" className="mt-sm text-center">{label}</Text>
      <Text accessibilityLiveRegion="polite" variant="caption" tone="muted" className="mt-sm text-center">{help}</Text>
      {onUseServerSuggestion ? <Pressable accessibilityRole="button" accessibilityLabel={t("glucose:trend.serverActionLabel")}
        onPress={onUseServerSuggestion} className="mt-sm min-h-touch-compact items-center justify-center">
        <Text variant="caption" weight="bold" tone="primary" constrained className="text-center">{t("glucose:trend.serverActionButton")}</Text>
      </Pressable> : null}
    </View>
  );
}
