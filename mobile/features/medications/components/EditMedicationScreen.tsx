import { useTranslation } from "react-i18next";
import { useState } from "react";
import { View } from "react-native";
import { CaretDownIcon } from "phosphor-react-native";

import { Text } from "../../../components/ui/Text";
import { colors, sizing } from "../../../constants/tokens";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { useMedicationCatalog, useMedicationNavigation, useMedicationRouteParams } from "../hooks/useMedicationView";
import { useMedicationFormValidation } from "../hooks/useMedicationFormValidation";
import { CalendarGlyph } from "./MedicationGlyphs";
import {
  FormField,
  MedicationScreenHeader,
  ToggleRow
} from "./MedicationForm";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function EditMedicationScreen() {
  const { t } = useTranslation(["medications","common"]);
  const router = useMedicationNavigation();
  const params = useMedicationRouteParams<{ id?: string | string[] }>();
  const { getMedicationById } = useMedicationCatalog();
  const medicationId = getParam(params.id);
  const medication = getMedicationById(medicationId);
  const [name, setName] = useState(medication?.genericName ?? "");
  const [strengthAmount, setStrengthAmount] = useState(medication?.strengthAmount ?? "");
  const [strengthUnit, setStrengthUnit] = useState(medication?.strengthUnit ?? "mg");
  const [notes, setNotes] = useState(medication?.instructions ?? "");
  const [startDate, setStartDate] = useState(medication?.startDate ?? "01.01.2026");
  const [endDate, setEndDate] = useState(medication?.endDate ?? "");
  const [remindersEnabled, setRemindersEnabled] = useState(
    medication?.remindersEnabled ?? true
  );

  const validation = useMedicationFormValidation(strengthAmount, startDate, endDate);

  if (!medication) {
    return (
      <ScreenContainer maxWidth="form">
        <MedicationScreenHeader onBack={() => router.back()} title={t("medications:form.editTitle")} />
        <Text variant="body" weight="semibold" tone="muted">{t("medications:form.missingMessage")}</Text>
      </ScreenContainer>
    );
  }

  const typeLabel = medication.type === "pill" ? t("medications:types.tabletLabel") : t("medications:types.insulinLabel");

  const goToSchedule = () => {
    if (!validation.validate()) return;
    router.push(`/medications/schedule?mode=edit&id=${medication.id}`);
  };

  return (
    <ScreenContainer maxWidth="form">
      <MedicationScreenHeader onBack={() => router.back()} title={t("medications:form.editTitle")} />

      <FormField label={t("medications:form.nameLabel")} onChangeText={setName} value={name} />
      <FormField
        editable={false}
        label={t("medications:form.typeLabel")}
        trailing={<CaretDownIcon size={sizing["icon-sm"]} color={colors.textMuted} />}
        value={typeLabel}
      />

      <View className="mb-lg">
        <Text variant="body" weight="extrabold" className="mb-xs">{t("medications:form.strengthLabel")}</Text>
        <Text variant="caption" weight="semibold" tone="muted" className="mb-md">
          {t("medications:form.strengthHint")}</Text>
        <View className="flex-row flex-wrap items-end gap-md">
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
            <FormField
              label={t("medications:form.strengthUnitLabel")}
              onChangeText={setStrengthUnit}
              trailing={<CaretDownIcon size={sizing["icon-sm"]} color={colors.textMuted} />}
              value={strengthUnit}
            />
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
