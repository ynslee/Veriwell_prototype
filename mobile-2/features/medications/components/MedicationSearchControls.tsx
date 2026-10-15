import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { colors, radii, spacing } from "../../../constants/theme";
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
    <View style={styles.searchInput}>
      <TextInput
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={styles.searchTextInput}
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
    <View style={styles.searchRow}>
      <Pressable
        accessibilityLabel={`Choose ${item.name}`}
        accessibilityRole="button"
        onPress={onSelect}
        style={({ pressed }) => [styles.searchRowMain, pressed && styles.pressed]}
      >
        <View style={styles.searchAvatar}>
          <Text style={styles.searchAvatarText}>{item.name.slice(0, 1).toUpperCase()}</Text>
        </View>
        <Text style={styles.searchName}>{item.name}</Text>
        <View style={styles.sourcePill}>
          <Text style={styles.sourcePillText}>
            {item.source === "manual" ? "Added by you" : "List"}
          </Text>
        </View>
      </Pressable>

      {onEdit ? (
        <Pressable
          accessibilityLabel={`Edit ${item.name}`}
          accessibilityRole="button"
          onPress={onEdit}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <EditGlyph />
        </Pressable>
      ) : null}

      {onDelete ? (
        <Pressable
          accessibilityLabel={`Delete ${item.name}`}
          accessibilityRole="button"
          onPress={onDelete}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <TrashGlyph />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.72
  },
  searchInput: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 54,
    minWidth: 248,
    paddingHorizontal: spacing.lg
  },
  searchTextInput: {
    color: colors.text,
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    minHeight: 48,
    padding: 0
  },
  searchRow: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 58,
    paddingHorizontal: spacing.md
  },
  searchRowMain: {
    alignItems: "center",
    borderRadius: radii.sm,
    flex: 1,
    flexDirection: "row",
    gap: spacing.md,
    minHeight: 52
  },
  searchAvatar: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: 20,
    height: 40,
    justifyContent: "center",
    width: 40
  },
  searchAvatarText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: "900"
  },
  searchName: {
    color: colors.text,
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "800"
  },
  sourcePill: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs
  },
  sourcePillText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "800"
  },
  iconButton: {
    alignItems: "center",
    borderRadius: radii.pill,
    height: 36,
    justifyContent: "center",
    width: 36
  }
});
