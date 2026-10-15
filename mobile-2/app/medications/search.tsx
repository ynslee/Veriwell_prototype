import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenContainer } from "../../components/ScreenContainer";
import { SectionCard } from "../../components/SectionCard";
import { colors, spacing } from "../../constants/theme";
import { medicationSearchItems } from "../../features/medications/api/mockMedications";
import {
  FormField,
  MedicationScreenHeader
} from "../../features/medications/components/MedicationForm";
import {
  MedicationSearchRow,
  SearchInput
} from "../../features/medications/components/MedicationFlowControls";
import type { MedicationSearchItem } from "../../features/medications/types";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function SearchMedicationScreen() {
  const params = useLocalSearchParams<{ query?: string | string[] }>();
  const initialQuery = getParam(params.query) ?? "";
  const [query, setQuery] = useState(initialQuery);
  const [items, setItems] = useState<MedicationSearchItem[]>(medicationSearchItems);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [editingName, setEditingName] = useState("");

  const normalizedQuery = query.trim().toLowerCase();

  const manualItems = useMemo(
    () =>
      items.filter(
        (item) =>
          item.source === "manual" &&
          (!normalizedQuery || item.name.toLowerCase().includes(normalizedQuery))
      ),
    [items, normalizedQuery]
  );

  const listedItems = useMemo(
    () =>
      items.filter(
        (item) =>
          item.source === "listed" &&
          (!normalizedQuery || item.name.toLowerCase().includes(normalizedQuery))
      ),
    [items, normalizedQuery]
  );

  const chooseMedication = (name: string) => {
    router.replace(`/medications/add?medicationName=${encodeURIComponent(name)}`);
  };

  const startEditing = (item: MedicationSearchItem) => {
    setEditingId(item.id);
    setEditingName(item.name);
  };

  const saveEditing = () => {
    if (!editingId || !editingName.trim()) {
      return;
    }

    setItems((current) =>
      current.map((item) =>
        item.id === editingId ? { ...item, name: editingName.trim() } : item
      )
    );
    setEditingId(undefined);
    setEditingName("");
  };

  const deleteMedication = (id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  };

  const canManuallyAdd = normalizedQuery.length > 0 && manualItems.length + listedItems.length === 0;

  return (
    <ScreenContainer>
      <MedicationScreenHeader onBack={() => router.back()} title="Search Medication" />

      <SearchInput
        onChangeText={setQuery}
        placeholder="Search Medication name"
        value={query}
      />

      {editingId ? (
        <SectionCard title="Edit medication">
          <FormField
            label="Medication name"
            onChangeText={setEditingName}
            value={editingName}
          />
          <View style={styles.editActions}>
            <PrimaryButton label="Save" onPress={saveEditing} style={styles.editButton} />
            <PrimaryButton
              label="Cancel"
              onPress={() => setEditingId(undefined)}
              style={styles.editButton}
              variant="secondary"
            />
          </View>
        </SectionCard>
      ) : null}

      <Text style={styles.sectionTitle}>Your medication</Text>
      <View style={styles.listShell}>
        {manualItems.map((item) => (
          <MedicationSearchRow
            item={item}
            key={item.id}
            onDelete={() => deleteMedication(item.id)}
            onEdit={() => startEditing(item)}
            onSelect={() => chooseMedication(item.name)}
          />
        ))}
        {manualItems.length === 0 ? (
          <Text style={styles.emptyText}>No manually added medication matches.</Text>
        ) : null}
      </View>

      <Text style={styles.sectionTitle}>Listed medication</Text>
      <View style={styles.listShell}>
        {listedItems.map((item) => (
          <MedicationSearchRow
            item={item}
            key={item.id}
            onSelect={() => chooseMedication(item.name)}
          />
        ))}
        {listedItems.length === 0 ? (
          <Text style={styles.emptyText}>No listed medication matches.</Text>
        ) : null}
      </View>

      {canManuallyAdd ? (
        <PrimaryButton
          label={`Add "${query.trim()}" manually`}
          onPress={() => chooseMedication(query.trim())}
          style={styles.manualButton}
          variant="secondary"
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "900",
    marginBottom: spacing.md,
    marginTop: spacing.xl
  },
  listShell: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 0,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden"
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    padding: spacing.lg
  },
  editActions: {
    flexDirection: "row",
    gap: spacing.md
  },
  editButton: {
    flex: 1
  },
  manualButton: {
    marginTop: spacing.xl
  }
});
