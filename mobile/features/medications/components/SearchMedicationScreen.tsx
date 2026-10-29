import { useTranslation } from "react-i18next";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Text } from "../../../components/ui/Text";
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
  const { t } = useTranslation(["medications","common"]);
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
    <ScreenContainer maxWidth="form">
      <MedicationScreenHeader onBack={() => router.back()} title={t("medications:search.title")} />

      <SearchInput
        onChangeText={setQuery}
        placeholder={t("medications:search.placeholder")}
        value={query}
      />

      {editingId ? (
        <SectionCard title={t("medications:search.editTitle")}>
          <FormField
            label={t("medications:search.nameLabel")}
            onChangeText={setEditingName}
            value={editingName}
          />
          <View className="flex-row flex-wrap gap-md">
            <PrimaryButton label={t("common:actions.save")} onPress={saveEditing} className="min-w-0 flex-1 basis-1/3" />
            <PrimaryButton
              label={t("common:actions.cancel")}
              onPress={() => setEditingId(undefined)}
              className="min-w-0 flex-1 basis-1/3"
              variant="secondary"
            />
          </View>
        </SectionCard>
      ) : null}

      <Text variant="section-title" weight="black" className="mb-md mt-xl">{t("medications:search.manualHeading")}</Text>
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
          <Text variant="small" weight="semibold" tone="muted" className="p-lg">{t("medications:search.emptyManualMessage")}</Text>
        ) : null}
      </View>

      <Text variant="section-title" weight="black" className="mb-md mt-xl">{t("medications:search.listedHeading")}</Text>
      <View className="overflow-hidden border border-border bg-surface" style={{ borderWidth: StyleSheet.hairlineWidth }}>
        {listedItems.map((item) => (
          <MedicationSearchRow
            item={item}
            key={item.id}
            onSelect={() => chooseMedication(item.name)}
          />
        ))}
        {listedItems.length === 0 ? (
          <Text variant="small" weight="semibold" tone="muted" className="p-lg">{t("medications:search.emptyListedMessage")}</Text>
        ) : null}
      </View>

      {canManuallyAdd ? (
        <PrimaryButton
          label={t("medications:search.manualAddButton", { name: query.trim() })}
          onPress={() => chooseMedication(query.trim())}
          className="mt-xl"
          variant="secondary"
        />
      ) : null}
    </ScreenContainer>
  );
}
