import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, Platform } from "react-native";

import { PrimaryButton } from "../../../../components/PrimaryButton";
import { ScreenContainer } from "../../../../components/ScreenContainer";
import { Text } from "../../../../components/ui/Text";
import { useEditGlucoseForm } from "../../hooks/useEditGlucoseForm";
import { GlucoseFormFields, GlucoseFormTagPicker } from "../GlucoseFormFields";
import { GlucoseDetailsActions } from "./GlucoseDetailsActions";
import { GlucoseDetailsFooter } from "./GlucoseDetailsFooter";
import { GlucoseDetailsHeader } from "./GlucoseDetailsHeader";
import { GlucoseReadingSection } from "./GlucoseReadingSection";
import { GlucoseTrendSection } from "./GlucoseTrendSection";


export function EditableGlucoseDetails({ measurementId, reviewFirst = false }: { measurementId?: string; reviewFirst?: boolean }) {
  const { t } = useTranslation(["glucose"]);
  const form = useEditGlucoseForm(measurementId, reviewFirst);
  const { fields, validationScroll } = form;
  const showTrendSection = false; // TODO: implement trend section for editable readings
  if (!form.available) {
    return (
      <ScreenContainer maxWidth="form" edges={["top", "right", "bottom", "left"]}
        scrollViewRef={validationScroll.scrollViewRef} contentRef={validationScroll.contentRef}>
        <Text variant="dialog-title" weight="black" className="mb-lg">{t("glucose:details.title")}</Text>
        <Text variant="small" tone="muted">{t("glucose:details.missingMessage")}</Text>
      </ScreenContainer>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} className="flex-1">
      <ScreenContainer maxWidth="form" edges={["top", "right", "bottom", "left"]}
        scrollViewRef={validationScroll.scrollViewRef} contentRef={validationScroll.contentRef}>
        <GlucoseDetailsHeader onClose={form.close} readOnly={!form.editing} />
        <GlucoseReadingSection
          readOnly={!form.editing}
          fieldRef={validationScroll.registerField("valueInput")}
          value={fields.draft.valueInput}
          unit={fields.draft.unit}
          error={fields.fieldErrors.valueInput}
          equivalentText={form.equivalentText}
          onChangeValue={fields.changeValue}
          onChangeUnit={form.changeUnit}
          onBlur={() => form.blurField("valueInput")}
        />
        { showTrendSection ? (
          <GlucoseTrendSection
            options={form.trendOptions}
            label={form.trendLabel}
            help={form.trendHelp}
            onSelect={form.selectTrend}
            onUseServerSuggestion={form.showServerTrendAction ? form.useServerTrend : undefined}
        />) : null}
        <GlucoseFormFields
          readOnly={!form.editing}
          registerField={validationScroll.registerField}
          form={fields}
          fieldErrors={fields.fieldErrors}
          onDateBlur={() => form.blurField("dateInput")}
          onTimeBlur={() => form.blurField("timeInput")}
        />
        {form.editing ? <GlucoseDetailsActions
          saving={form.saving}
          deleting={form.deleting}
          error={fields.error}
          onDiscard={form.close}
          onSave={form.save}
        /> : <>
          <PrimaryButton label={t("glucose:details.editButton")} accessibilityLabel={t("glucose:details.editMeasurementLabel")}
            onPress={form.startEditing} disabled={form.saving || form.deleting} className="mb-lg" />
          {fields.error ? <Text accessibilityRole="alert" variant="body" tone="danger" className="mb-lg">{fields.error}</Text> : null}
        </>}
        <GlucoseDetailsFooter
          sourceLabel={form.sourceLabel}
          createdAtLabel={form.createdAtLabel}
          updatedAtLabel={form.updatedAtLabel}
          saving={form.saving}
          deleting={form.deleting}
          onDelete={form.confirmDelete}
        />
      </ScreenContainer>
      {form.editing ? <GlucoseFormTagPicker form={fields} /> : null}
    </KeyboardAvoidingView>
  );
}
