import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { SectionCard } from "../../../components/SectionCard";
import { useMedicationCatalog, useMedicationNavigation, useMedicationRouteParams } from "../hooks/useMedicationView";
import {
  FormField,
  MedicationScreenHeader
} from "./MedicationForm";
import {
  MedicationSearchRow,
  SearchInput
} from "./MedicationSearchControls";
import type { MedicationSearchItem } from "../types";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function SearchMedicationScreen() {
  const router = useMedicationNavigation();
  const params = useMedicationRouteParams<{ query?: string | string[] }>();
  const { medicationSearchItems } = useMedicationCatalog();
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
          <View className="flex-row gap-md">
            <PrimaryButton label="Save" onPress={saveEditing} className="flex-1" />
            <PrimaryButton
              label="Cancel"
              onPress={() => setEditingId(undefined)}
              className="flex-1"
              variant="secondary"
            />
          </View>
        </SectionCard>
      ) : null}

      <Text className="mb-md mt-xl text-[17px] font-black text-text">Your medication</Text>
      <View className="overflow-hidden border border-border bg-surface" style={{ borderWidth: StyleSheet.hairlineWidth }}>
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
          <Text className="p-lg text-[14px] font-semibold leading-[20px] text-text-muted">No manually added medication matches.</Text>
        ) : null}
      </View>

      <Text className="mb-md mt-xl text-[17px] font-black text-text">Listed medication</Text>
      <View className="overflow-hidden border border-border bg-surface" style={{ borderWidth: StyleSheet.hairlineWidth }}>
        {listedItems.map((item) => (
          <MedicationSearchRow
            item={item}
            key={item.id}
            onSelect={() => chooseMedication(item.name)}
          />
        ))}
        {listedItems.length === 0 ? (
          <Text className="p-lg text-[14px] font-semibold leading-[20px] text-text-muted">No listed medication matches.</Text>
        ) : null}
      </View>

      {canManuallyAdd ? (
        <PrimaryButton
          label={`Add "${query.trim()}" manually`}
          onPress={() => chooseMedication(query.trim())}
          className="mt-xl"
          variant="secondary"
        />
      ) : null}
    </ScreenContainer>
  );
}
