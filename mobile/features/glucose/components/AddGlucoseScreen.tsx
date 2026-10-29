import { KeyboardAvoidingView, Platform, TextInput, View } from "react-native";
import { Text } from "../../../components/ui/Text";

import { GlucoseUnitDropdown } from "./GlucoseUnitDropdown";
import { GlucoseFormFields, GlucoseFormPickers } from "./GlucoseFormFields";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { colors, fontScaling, typography } from "../../../constants/tokens";
import { useAddGlucoseForm } from "../hooks/useAddGlucoseForm";

export function AddGlucoseScreen() {
  const form = useAddGlucoseForm();
  const { fields } = form;
  return (
    <KeyboardAvoidingView
      behavior={Platform.select({ ios: "padding", android: undefined })}
      className="flex-1"
    >
      <ScreenContainer maxWidth="form" edges={["right", "bottom", "left"]} scrollViewRef={form.validationScroll.scrollViewRef} contentRef={form.validationScroll.contentRef}>
        <View className="mb-xl">
          <Text variant="headline" weight="extrabold" className="mb-sm">Blood glucose</Text>
          <Text variant="small" tone="muted">Record a manual glucose measurement.</Text>
        </View>

        <View ref={form.validationScroll.registerField("valueInput")} collapsable={false} className="z-20 mb-lg rounded-dialog border border-border bg-surface p-lg">
          <Text variant="small" weight="bold" className="mb-sm">Blood glucose value</Text>
          <View className="flex-row flex-wrap items-start gap-md">
            <View className="min-w-0 flex-1 basis-1/2">
              <TextInput
                accessibilityLabel="Blood glucose value"
                inputMode={fields.draft.unit === "mg/dL" ? "numeric" : "decimal"}
                keyboardType={fields.draft.unit === "mg/dL" ? "number-pad" : "decimal-pad"}
                showSoftInputOnFocus
                onChangeText={fields.changeValue}
                onBlur={() => form.blurField("valueInput")}
                placeholder={fields.draft.unit === "mmol/L" ? "6.4" : "115"}
                placeholderTextColor={colors.disabled}
                allowFontScaling
                maxFontSizeMultiplier={fontScaling.constrainedMax}
                className="min-h-input rounded-md border border-border bg-surface px-lg py-sm text-text"
                style={{ fontSize: typography["section-title"].size, lineHeight: typography["section-title"].lineHeight }}
                value={fields.draft.valueInput}
              />
              {fields.fieldErrors.valueInput ? <Text accessibilityLiveRegion="polite" variant="caption" weight="bold" tone="danger" className="mt-xs">{fields.fieldErrors.valueInput}</Text> : null}
            </View>
            <View className="max-w-full">
              <GlucoseUnitDropdown value={fields.draft.unit} onChange={form.changeUnit} />
            </View>
          </View>
        </View>

        <GlucoseFormFields registerField={form.validationScroll.registerField} form={fields} requiredContext wrapWhen fieldErrors={fields.fieldErrors} onDateBlur={() => form.blurField("dateInput")} onTimeBlur={() => form.blurField("timeInput")} />

        <Text variant="small" tone="muted" className="mb-lg">Source: Manual entry</Text>
        {form.statusText ? <Text accessibilityLiveRegion="polite" variant="small" tone="muted" className="mb-lg">
          {form.statusText}
        </Text> : null}

        {fields.error ? (
          <Text accessibilityLiveRegion="polite" variant="body" weight="bold" tone="danger" className="mb-lg">
            {fields.error}
          </Text>
        ) : null}

        <PrimaryButton
          accessibilityLabel="Save glucose measurement"
          label={form.isSaving ? "Saving…" : "Save measurement"}
          onPress={form.save}
          disabled={form.isSaving}
          className="mt-sm"
        />
      </ScreenContainer>
      <GlucoseFormPickers form={fields} />
    </KeyboardAvoidingView>
  );
}
