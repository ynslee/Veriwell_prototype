import { KeyboardAvoidingView, Platform, Text, TextInput, View } from "react-native";

import { GlucoseUnitDropdown } from "./GlucoseUnitDropdown";
import { GlucoseFormFields, GlucoseFormPickers } from "./GlucoseFormFields";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { colors } from "../../../constants/theme";
import { useAddGlucoseForm } from "../hooks/useAddGlucoseForm";

export function AddGlucoseScreen() {
  const form = useAddGlucoseForm();
  const { fields } = form;
  return (
    <KeyboardAvoidingView
      behavior={Platform.select({ ios: "padding", android: undefined })}
      className="flex-1"
    >
      <ScreenContainer scrollViewRef={form.validationScroll.scrollViewRef} contentRef={form.validationScroll.contentRef}>
        <View className="mb-xl">
          <Text className="mb-sm text-[30px] font-extrabold text-text">Blood glucose</Text>
          <Text className="text-base leading-[23px] text-text-muted">Record a manual glucose measurement.</Text>
        </View>

        <View ref={form.validationScroll.registerField("valueInput")} collapsable={false} className="z-20 mb-lg rounded-[24px] border border-border bg-surface p-lg">
          <Text className="mb-sm text-base font-bold text-text">Blood glucose value</Text>
          <View className="flex-row items-start gap-md">
            <View className="min-w-0 flex-1">
              <TextInput
                accessibilityLabel="Blood glucose value"
                inputMode={fields.draft.unit === "mg/dL" ? "numeric" : "decimal"}
                keyboardType={fields.draft.unit === "mg/dL" ? "number-pad" : "decimal-pad"}
                onChangeText={fields.changeValue}
                onBlur={() => form.blurField("valueInput")}
                placeholder={fields.draft.unit === "mmol/L" ? "6.4" : "115"}
                placeholderTextColor={colors.disabled}
                className="min-h-[52px] rounded-md border border-border bg-surface px-lg text-[18px] text-text"
                value={fields.draft.valueInput}
              />
              {fields.fieldErrors.valueInput ? <Text accessibilityLiveRegion="polite" className="mt-xs text-sm font-bold text-danger">{fields.fieldErrors.valueInput}</Text> : null}
            </View>
            <View className="w-[116px]">
              <GlucoseUnitDropdown value={fields.draft.unit} onChange={form.changeUnit} />
            </View>
          </View>
        </View>

        <GlucoseFormFields registerField={form.validationScroll.registerField} form={fields} requiredContext wrapWhen fieldErrors={fields.fieldErrors} onDateBlur={() => form.blurField("dateInput")} onTimeBlur={() => form.blurField("timeInput")} />

        <Text className="mb-lg text-base text-text-muted">Source: Manual entry</Text>
        {form.statusText ? <Text accessibilityLiveRegion="polite" className="mb-lg text-base text-text-muted">
          {form.statusText}
        </Text> : null}

        {fields.error ? (
          <Text accessibilityLiveRegion="polite" className="mb-lg text-[15px] font-bold leading-[22px] text-danger">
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
