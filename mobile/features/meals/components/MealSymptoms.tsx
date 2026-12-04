import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import type { MealFlow } from "../hooks/useMealFlow";
import { MealAction, MealChip, MealDialog, MealField } from "./MealUI";

export function MealSymptoms({ model: m, readOnly }: { model: MealFlow; readOnly: boolean }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const { t } = m;
  const selected = m.symptomOptions.filter(symptom => m.activeMeal.symptoms.includes(symptom.id));
  return <>
    <Text variant="section-title">{t("meals:symptoms.title")}</Text>
    {selected.length ? (
      <View className="flex-row flex-wrap gap-sm">
        {selected.map(symptom => <View key={symptom.id} className="rounded-pill bg-primary px-md py-sm">
          <Text variant="small" weight="semibold" tone="inverse">{symptom.label}</Text>
        </View>)}
      </View>
    ) : <Text variant="body" tone="muted">{t("meals:symptoms.empty")}</Text>}
    {!readOnly ? <MealAction secondary
      label={selected.length ? t("meals:symptoms.editAction") : t("meals:symptoms.addAction")}
      onPress={() => setPickerOpen(true)} /> : null}
    {!readOnly && pickerOpen ? <MealSymptomPicker model={m} onClose={() => setPickerOpen(false)} /> : null}
  </>;
}

function cleanSymptomName(value: string) {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ");
}

function MealSymptomPicker({ model: m, onClose }: { model: MealFlow; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState(m.activeMeal.symptoms);
  const [creationFailed, setCreationFailed] = useState(false);
  const { t } = m;
  const name = cleanSymptomName(query);
  const term = name.toLowerCase();
  const results = m.symptomOptions.filter(symptom =>
    (!symptom.retired || m.activeMeal.symptoms.includes(symptom.id)) &&
    cleanSymptomName(symptom.label).toLowerCase().includes(term)
  );
  const canCreate = m.connected && !!name && name.length <= 80 &&
    !results.some(symptom => cleanSymptomName(symptom.label).toLowerCase() === term);

  async function create() {
    setCreationFailed(false);
    try {
      const symptom = await m.createSymptom(name);
      setSelectedIds(ids => ids.includes(symptom.code) ? ids : [...ids, symptom.code]);
      setQuery("");
    } catch {
      setCreationFailed(true);
    }
  }

  return <MealDialog open title={t("meals:symptoms.title")} close={onClose} closeLabel={t("common:actions.cancel")}>
    <View className="gap-md">
      <MealField autoCapitalize="none" autoCorrect={false} label={t("meals:symptoms.searchLabel")}
        maxLength={80} editable={!m.creatingSymptom} value={query}
        onChangeText={value => { setQuery(value); setCreationFailed(false); }} />
      {m.vocabularyLoading || m.creatingSymptom ? <Text accessibilityLiveRegion="polite" variant="small" tone="muted">{t("common:status.waitingMessage")}</Text> : null}
      {m.vocabularyError ? <>
        <Text accessibilityRole="alert" variant="small" tone="danger">{t("meals:symptoms.loadError")}</Text>
        <MealAction secondary label={t("common:actions.retry")} onPress={() => { void m.retryVocabulary(); }} />
      </> : null}
      {results.length ? (
        <ScrollView className="max-h-tag-results-max" keyboardShouldPersistTaps="handled" nestedScrollEnabled>
          <View className="flex-row flex-wrap gap-sm">
            {results.map(symptom => <MealChip key={symptom.id} label={symptom.label}
              selected={selectedIds.includes(symptom.id)}
              onPress={() => setSelectedIds(ids => ids.includes(symptom.id)
                ? ids.filter(id => id !== symptom.id)
                : [...ids, symptom.id])} />)}
          </View>
        </ScrollView>
      ) : !m.vocabularyError && !m.vocabularyLoading ? <Text accessibilityLiveRegion="polite" variant="small" tone="muted">{t("meals:symptoms.noMatches")}</Text> : null}
      {canCreate ? <MealAction secondary disabled={m.creatingSymptom} label={t("meals:symptoms.createAction", { name })}
        onPress={() => { void create(); }} /> : null}
      {creationFailed ? <Text accessibilityRole="alert" variant="small" tone="danger">{t("meals:symptoms.createError")}</Text> : null}
      <MealAction label={t("common:actions.done")} disabled={m.creatingSymptom}
        onPress={() => { m.setSymptoms(selectedIds); onClose(); }} />
    </View>
  </MealDialog>;
}
