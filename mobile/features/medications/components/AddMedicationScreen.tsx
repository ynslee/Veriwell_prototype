import { useTranslation } from "react-i18next";
import { medicationTypeOptions } from "../constants";
import { useState } from "react";
import { View } from "react-native";

import { Text } from "../../../components/ui/Text";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { useMedicationFormValidation } from "../hooks/useMedicationFormValidation";
import { CalendarGlyph, SearchGlyph } from "./MedicationGlyphs";
import {
  FormField,
  MedicationScreenHeader,
  ToggleRow
} from "./MedicationForm";
import { OptionChip, SelectableField } from "./MedicationChoiceControls";
import { useMedicationNavigation, useMedicationRouteParams } from "../hooks/useMedicationView";


const strengthUnits = ["mg", "g", "ml", "mcg", "units"];

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function AddMedicationScreen() {
  const { t } = useTranslation(["medications","common"]);
  const router = useMedicationNavigation();
  const params = useMedicationRouteParams<{ medicationName?: string | string[] }>();
  const name = getParam(params.medicationName) ?? "";
  const [type, setType] = useState("Tablet");
  const [strengthAmount, setStrengthAmount] = useState("");
  const [strengthUnit, setStrengthUnit] = useState("mg");
  const [notes, setNotes] = useState("");
  const [startDate, setStartDate] = useState("01.01.2026");
  const [endDate, setEndDate] = useState("");
  const [remindersEnabled, setRemindersEnabled] = useState(true);

  const validation = useMedicationFormValidation(strengthAmount, startDate, endDate);

  const openSearch = () => {
    const query = name ? `?query=${encodeURIComponent(name)}` : "";
    router.push(`/medications/search${query}`);
  };

  const goToSchedule = () => {
    if (!validation.validate()) return;
    const medicationName = name || t("medications:form.newName");
    router.push(
      `/medications/schedule?mode=add&name=${encodeURIComponent(medicationName)}&type=${encodeURIComponent(type)}&strength=${encodeURIComponent(strengthAmount.trim() || "500")}&unit=${encodeURIComponent(strengthUnit)}`
    );
  };

  return (
    <ScreenContainer maxWidth="form">
      <MedicationScreenHeader onBack={() => router.back()} title={t("medications:form.addTitle")} />

      <SelectableField
        label={t("medications:form.nameLabel")}
        onPress={openSearch}
        placeholder={t("medications:form.namePlaceholder")}
        trailing={<SearchGlyph />}
        value={name}
      />

      <Text variant="body" weight="extrabold" className="mb-sm">{t("medications:form.typeLabel")}</Text>
      <View className="mb-lg flex-row flex-wrap gap-sm">
        {medicationTypeOptions.map(({ value: medicationType, labelKey }) => (
          <OptionChip
            key={medicationType}
            label={t(labelKey)}
            onPress={() => setType(medicationType)}
            selected={type === medicationType}
          />
        ))}
      </View>

      <View className="mb-lg">
        <Text variant="body" weight="extrabold" className="mb-sm">{t("medications:form.strengthLabel")}</Text>
        <Text variant="caption" weight="semibold" tone="muted" className="mb-md">
          {t("medications:form.strengthHint")}</Text>
        <View className="flex-row flex-wrap gap-md">
          <View className="min-w-0 flex-1 basis-1/3">
            <FormField
              label={t("medications:form.strengthAmountLabel")}
              error={validation.strengthError}
              keyboardType="decimal-pad"
              onChangeText={setStrengthAmount}
              placeholder={t("medications:form.strengthAmountPlaceholder")}
              value={strengthAmount}
            />
          </View>
          <View className="min-w-0 flex-1 basis-1/3">
            <Text variant="body" weight="extrabold" className="mb-sm">{t("medications:form.strengthUnitLabel")}</Text>
            <View className="flex-row flex-wrap gap-sm">
              {strengthUnits.map((unit) => (
                <OptionChip
                  key={unit}
                  label={unit === "units" ? t("medications:types.genericUnitLabel") : unit}
                  onPress={() => setStrengthUnit(unit)}
                  selected={strengthUnit === unit}
                />
              ))}
            </View>
          </View>
        </View>
      </View>

      <FormField
        label={t("medications:form.notesLabel")}
        multiline
        onChangeText={setNotes}
        placeholder={t("medications:form.notesPlaceholder")}
        value={notes}
      />

      <View className="flex-row flex-wrap items-end gap-md">
        <View className="min-w-0 flex-1 basis-1/3">
          <FormField
            label={t("medications:form.startDateLabel")}
            error={validation.startDateError}
            onChangeText={setStartDate}
            trailing={<CalendarGlyph />}
            value={startDate}
          />
        </View>
        <View className="min-w-0 flex-1 basis-1/3">
          <FormField
            label={t("medications:form.endDateLabel")}
            error={validation.endDateError}
            onChangeText={setEndDate}
            placeholder={t("medications:form.datePlaceholder")}
            trailing={<CalendarGlyph />}
            value={endDate}
          />
        </View>
      </View>

      <ToggleRow
        enabled={remindersEnabled}
        label={t("medications:form.remindersLabel")}
        onPress={() => setRemindersEnabled((current) => !current)}
      />

      <View className="flex-row flex-wrap gap-md">
        <View className="min-w-0 flex-1 basis-1/3"><PrimaryButton label={t("common:actions.next")} onPress={goToSchedule} /></View>
        <View className="min-w-0 flex-1 basis-1/3"><PrimaryButton
          label={t("common:actions.cancel")}
          onPress={() => router.back()}
          variant="secondary"
        /></View>
      </View>
    </ScreenContainer>
  );
}
