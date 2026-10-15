import { Pressable, Text, TextInput, View } from "react-native";

import { colors } from "../../../constants/theme";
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
  return (
    <View className="min-h-[54px] min-w-[248px] flex-row items-center gap-sm self-start rounded-pill border border-border bg-surface-muted px-lg">
      <TextInput
        className="min-h-[48px] flex-1 p-0 text-base font-bold text-text"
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
  return (
    <View className="min-h-[58px] flex-row items-center gap-sm border-b border-border bg-surface px-md">
      <Pressable
        accessibilityLabel={`Choose ${item.name}`}
        accessibilityRole="button"
        onPress={onSelect}
        className="min-h-[52px] flex-1 flex-row items-center gap-md rounded-sm"
        style={({ pressed }) => pressed ? { opacity: 0.72 } : undefined}
      >
        <View className="h-[40px] w-[40px] items-center justify-center rounded-[20px] bg-primary">
          <Text className="text-base font-black text-surface">{item.name.slice(0, 1).toUpperCase()}</Text>
        </View>
        <Text className="flex-shrink text-base font-extrabold text-text">{item.name}</Text>
        <View className="rounded-pill bg-surface-muted px-md py-xs">
          <Text className="text-[11px] font-extrabold text-text-muted">
            {item.source === "manual" ? "Added by you" : "List"}
          </Text>
        </View>
      </Pressable>

      {onEdit ? (
        <Pressable
          accessibilityLabel={`Edit ${item.name}`}
          accessibilityRole="button"
          onPress={onEdit}
          className="h-[36px] w-[36px] items-center justify-center rounded-pill"
          style={({ pressed }) => pressed ? { opacity: 0.72 } : undefined}
        >
          <EditGlyph />
        </Pressable>
      ) : null}

      {onDelete ? (
        <Pressable
          accessibilityLabel={`Delete ${item.name}`}
          accessibilityRole="button"
          onPress={onDelete}
          className="h-[36px] w-[36px] items-center justify-center rounded-pill"
          style={({ pressed }) => pressed ? { opacity: 0.72 } : undefined}
        >
          <TrashGlyph />
        </Pressable>
      ) : null}
    </View>
  );
}
