import { FormTextInput } from "../../../components/FormTextInput";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { Text } from "../../../components/ui/Text";
import { colors, fontScaling, fontWeights, opacity, typography } from "../../../constants/tokens";
import type { MedicationSearchItem } from "../types";

import {
  EditGlyph,
  SearchGlyph,
  TrashGlyph
} from "./MedicationGlyphs";

interface SearchInputProps {
  onChangeText: (value: string) => void;
  placeholder: string;
  value: string;
}

export function SearchInput({ onChangeText, placeholder, value }: SearchInputProps) {
  const { t } = useTranslation(["medications"]);
  return (
    <View className="min-h-input w-full flex-row items-center gap-sm rounded-full border border-border bg-surface-muted px-lg">
      <FormTextInput
        accessibilityLabel={t("medications:search.inputLabel")}
        allowFontScaling
        maxFontSizeMultiplier={fontScaling.constrainedMax}
        className="min-h-input min-w-0 flex-1 px-0 py-sm text-text"
        style={{ fontSize: typography.small.size, lineHeight: typography.small.lineHeight, fontWeight: fontWeights.bold }}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        value={value}
      />
      <SearchGlyph />
    </View>
  );
}

interface MedicationSearchRowProps {
  item: MedicationSearchItem;
  onDelete?: () => void;
  onEdit?: () => void;
  onSelect: () => void;
}

export function MedicationSearchRow({
  item,
  onDelete,
  onEdit,
  onSelect
}: MedicationSearchRowProps) {
  const { t } = useTranslation(["medications"]);
  return (
    <View className="flex-row flex-wrap items-center gap-sm border-b border-border bg-surface px-md py-xs">
      <Pressable
        accessibilityLabel={t("medications:search.chooseLabel", { name: item.name })}
        accessibilityRole="button"
        onPress={onSelect}
        className="min-h-button min-w-0 flex-1 basis-1/2 flex-row items-center gap-md rounded-sm"
        style={({ pressed }) => pressed ? { opacity: opacity.mock } : undefined}
      >
        <View className="size-avatar-md shrink-0 items-center justify-center rounded-full bg-primary">
          <Text variant="small" weight="black" tone="inverse" constrained>{item.name.slice(0, 1).toUpperCase()}</Text>
        </View>
        <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-xs">
          <Text variant="small" weight="extrabold" className="max-w-full shrink">{item.name}</Text>
          <View className="max-w-full rounded-full bg-surface-muted px-md py-xs">
            <Text variant="caption" weight="extrabold" tone="muted">
              {item.source === "manual" ? t("medications:search.manualSourceLabel") : t("medications:search.listedSourceLabel")}
            </Text>
          </View>
        </View>
      </Pressable>

      {onEdit ? (
        <Pressable
          accessibilityLabel={t("medications:search.editLabel", { name: item.name })}
          accessibilityRole="button"
          onPress={onEdit}
          className="size-touch-compact shrink-0 items-center justify-center rounded-full"
          style={({ pressed }) => pressed ? { opacity: opacity.mock } : undefined}
        >
          <EditGlyph />
        </Pressable>
      ) : null}

      {onDelete ? (
        <Pressable
          accessibilityLabel={t("medications:search.deleteLabel", { name: item.name })}
          accessibilityRole="button"
          onPress={onDelete}
          className="size-touch-compact shrink-0 items-center justify-center rounded-full"
          style={({ pressed }) => pressed ? { opacity: opacity.mock } : undefined}
        >
          <TrashGlyph />
        </Pressable>
      ) : null}
    </View>
  );
}
