import { KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { ArrowUpIcon, ArrowDownIcon, TrendUpIcon, TrendDownIcon, MinusIcon, XIcon, CheckIcon, DropIcon } from "phosphor-react-native";

import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { colors } from "../../../constants/theme";
import { GlucoseFormFields, GlucoseFormPickers } from "./GlucoseFormFields";
import { useEditGlucoseForm } from "../hooks/useEditGlucoseForm";
import { useGlucose } from "../hooks/GlucoseProvider";
import { GlucoseUnitDropdown } from "./GlucoseUnitDropdown";
import { RemoteGlucoseDetails } from "./RemoteGlucoseDetails";

const trendIcons = {
  soaring_high: ArrowUpIcon,
  relatively_high: TrendUpIcon,
  about_same: MinusIcon,
  relatively_low: TrendDownIcon,
  soaring_down: ArrowDownIcon
};
interface GlucoseDetailsScreenProps {
  measurementId?: string;
}

export function GlucoseDetailsScreen({ measurementId }: GlucoseDetailsScreenProps) {
  const { isRemote, measurements } = useGlucose();
  const measurement = measurements.find((item) => item.id === measurementId);
  return isRemote && measurement?.source !== "manual"
    ? <RemoteGlucoseDetails measurementId={measurementId} />
    : <EditableGlucoseDetails measurementId={measurementId} />;
}

function EditableGlucoseDetails({ measurementId }: GlucoseDetailsScreenProps) {
  const form = useEditGlucoseForm(measurementId);
  const { fields } = form;
  if (!form.available) {
    return (
      <ScreenContainer>
        <Text className="mb-lg text-[24px] font-black text-text">Glucose reading</Text>
        <Text className="text-base leading-[23px] text-text-muted">This reading is no longer available.</Text>
      </ScreenContainer>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} className="flex-1">
      <ScreenContainer scrollViewRef={form.validationScroll.scrollViewRef} contentRef={form.validationScroll.contentRef}>
        <View className="mb-xl flex-row items-center gap-md">
          <View className="h-[46px] w-[46px] items-center justify-center rounded-pill bg-surface-muted">
            <DropIcon size={26} color={colors.primary} />
          </View>
          <View className="flex-1">
            <Text className="text-[26px] font-black text-text">Blood glucose</Text>
            <Text className="text-base text-text-muted">Edit reading</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close glucose reading" onPress={form.close} className="h-[44px] w-[44px] items-center justify-center rounded-pill bg-surface-muted">
            <XIcon size={22} color={colors.textMuted} />
          </Pressable>
        </View>

        <View ref={form.validationScroll.registerField("valueInput")} collapsable={false} className="mb-lg rounded-[24px] border border-border bg-surface px-lg py-xl">
          <Text className="text-center text-sm font-bold text-text-muted">Blood glucose value</Text>
          <TextInput
            accessibilityLabel="Blood glucose value"
            keyboardType={fields.draft.unit === "mg/dL" ? "number-pad" : "decimal-pad"}
            inputMode={fields.draft.unit === "mg/dL" ? "numeric" : "decimal"}
            onChangeText={fields.changeValue}
            onBlur={() => form.blurField("valueInput")}
            className="min-h-[112px] text-center text-[72px] font-extrabold text-text"
            value={fields.draft.valueInput}
          />
          {fields.fieldErrors.valueInput ? <Text accessibilityLiveRegion="polite" className="mb-md text-center text-sm font-bold text-danger">{fields.fieldErrors.valueInput}</Text> : null}
          <View className="z-30 self-center">
            <GlucoseUnitDropdown value={fields.draft.unit} onChange={form.changeUnit} />
          </View>
          <Text accessibilityLabel="Equivalent glucose value" className="mt-sm text-center text-sm text-text-muted">
            {form.equivalentText}
          </Text>
          <Text className="mb-md mt-xl text-center text-base text-text-muted">Trend (optional)</Text>
          <View className="flex-row justify-center gap-xs">
            {form.trendOptions.map(({ value: option, label, selected }) => {
              const Icon = trendIcons[option];
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected }}
                  onPress={() => form.selectTrend(option)}
                  className={`h-[44px] w-[44px] items-center justify-center rounded-pill border-2 ${selected ? "border-primary bg-surface-muted" : "border-surface-muted bg-surface-muted"}`}
                >
                  <Icon size={22} color={selected ? colors.primary : colors.textMuted} />
                </Pressable>
              );
            })}
          </View>
          <Text accessibilityLiveRegion="polite" className="mt-sm text-center text-sm text-text-muted">{form.trendLabel}</Text>
          <Text accessibilityLiveRegion="polite" className="mt-sm text-center text-sm text-text-muted">{form.trendHelp}</Text>
          {form.showServerTrendAction ? <Pressable accessibilityRole="button" accessibilityLabel="Use server trend suggestion" onPress={form.useServerTrend} className="mt-sm min-h-[44px] items-center justify-center"><Text className="text-sm font-bold text-primary">Use server suggestion</Text></Pressable> : null}
        </View>

        <GlucoseFormFields registerField={form.validationScroll.registerField} form={fields} fieldErrors={fields.fieldErrors} onDateBlur={() => form.blurField("dateInput")} onTimeBlur={() => form.blurField("timeInput")} />

        <View className="mb-lg flex-row gap-md">
          <Pressable accessibilityRole="button" accessibilityLabel="Discard glucose changes" disabled={form.saving || form.deleting} onPress={form.close} className="min-h-[52px] flex-row items-center justify-center gap-sm rounded-md bg-surface-muted px-lg">
            <XIcon size={20} color={colors.textMuted} /><Text className="text-base font-bold text-text-muted">Discard</Text>
          </Pressable>
          <View className="flex-1"><PrimaryButton accessibilityLabel="Save glucose changes" label={form.saving ? "Saving…" : "Save reading"} disabled={form.saving || form.deleting} className="flex-row gap-sm" leadingIcon={<CheckIcon size={20} color={colors.surface} />} onPress={form.save} /></View>
        </View>
        {fields.error ? <Text accessibilityLiveRegion="polite" className="mb-lg text-[15px] font-bold text-danger">{fields.error}</Text> : null}
        <View className="mb-lg gap-sm">
          <Text className="text-base text-text-muted">Source: {form.sourceLabel}</Text>
          <Text className="text-base text-text-muted">Created: {form.createdAtLabel}</Text>
          <Text className="text-base text-text-muted">Updated: {form.updatedAtLabel}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Delete reading" disabled={form.saving || form.deleting} onPress={form.confirmDelete} className="mt-md min-h-[52px] items-center justify-center rounded-md border border-danger bg-surface">
          <Text style={{ color: colors.danger }} className="text-[17px] font-extrabold">{form.deleting ? "Deleting…" : "Delete reading"}</Text>
        </Pressable>
      </ScreenContainer>
      <GlucoseFormPickers form={fields} />
    </KeyboardAvoidingView>
  );
}
