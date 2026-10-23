import { KeyboardAvoidingView, Platform, Pressable, TextInput, View } from "react-native";
import { ArrowUpIcon, ArrowDownIcon, TrendUpIcon, TrendDownIcon, MinusIcon, XIcon, CheckIcon, DropIcon } from "phosphor-react-native";

import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { Text } from "../../../components/ui/Text";
import { colors, fontScaling, fontWeights, sizing, typography } from "../../../constants/tokens";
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
      <ScreenContainer maxWidth="form" edges={["right", "bottom", "left"]} scrollViewRef={form.validationScroll.scrollViewRef} contentRef={form.validationScroll.contentRef}>
        <Text variant="dialog-title" weight="black" className="mb-lg">Glucose reading</Text>
        <Text variant="small" tone="muted">This reading is no longer available.</Text>
      </ScreenContainer>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} className="flex-1">
      <ScreenContainer maxWidth="form" edges={["right", "bottom", "left"]} scrollViewRef={form.validationScroll.scrollViewRef} contentRef={form.validationScroll.contentRef}>
        <View className="mb-xl flex-row items-center gap-md">
          <View className="size-avatar-lg shrink-0 items-center justify-center rounded-full bg-surface-muted">
            <DropIcon size={sizing["icon-lg"]} color={colors.primary} />
          </View>
          <View className="min-w-0 flex-1">
            <Text variant="page-title" weight="black">Blood glucose</Text>
            <Text variant="small" tone="muted">Edit reading</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close glucose reading" onPress={form.close} className="size-touch-compact shrink-0 items-center justify-center rounded-full bg-surface-muted">
            <XIcon size={sizing["icon-md"]} color={colors.textMuted} />
          </Pressable>
        </View>

        <View ref={form.validationScroll.registerField("valueInput")} collapsable={false} className="mb-lg rounded-dialog border border-border bg-surface px-lg py-xl">
          <Text variant="caption" weight="bold" tone="muted" className="text-center">Blood glucose value</Text>
          <TextInput
            accessibilityLabel="Blood glucose value"
            keyboardType={fields.draft.unit === "mg/dL" ? "number-pad" : "decimal-pad"}
            inputMode={fields.draft.unit === "mg/dL" ? "numeric" : "decimal"}
            onChangeText={fields.changeValue}
            onBlur={() => form.blurField("valueInput")}
            allowFontScaling
            maxFontSizeMultiplier={fontScaling.constrainedMax}
            className="min-h-input py-md text-center text-text"
            style={readingInputStyle}
            value={fields.draft.valueInput}
          />
          {fields.fieldErrors.valueInput ? <Text accessibilityLiveRegion="polite" variant="caption" weight="bold" tone="danger" className="mb-md text-center">{fields.fieldErrors.valueInput}</Text> : null}
          <View className="z-30 max-w-full self-center">
            <GlucoseUnitDropdown value={fields.draft.unit} onChange={form.changeUnit} />
          </View>
          <Text accessibilityLabel="Equivalent glucose value" variant="caption" tone="muted" className="mt-sm text-center">
            {form.equivalentText}
          </Text>
          <Text variant="small" tone="muted" className="mb-md mt-xl text-center">Trend (optional)</Text>
          <View className="flex-row flex-wrap justify-center gap-xs">
            {form.trendOptions.map(({ value: option, label, selected }) => {
              const Icon = trendIcons[option];
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected }}
                  onPress={() => form.selectTrend(option)}
                  className={`size-touch-compact items-center justify-center rounded-full border-2 ${selected ? "border-primary bg-surface-muted" : "border-surface-muted bg-surface-muted"}`}
                >
                  <Icon size={sizing["icon-md"]} color={selected ? colors.primary : colors.textMuted} />
                </Pressable>
              );
            })}
          </View>
          <Text accessibilityLiveRegion="polite" variant="caption" tone="muted" className="mt-sm text-center">{form.trendLabel}</Text>
          <Text accessibilityLiveRegion="polite" variant="caption" tone="muted" className="mt-sm text-center">{form.trendHelp}</Text>
          {form.showServerTrendAction ? <Pressable accessibilityRole="button" accessibilityLabel="Use server trend suggestion" onPress={form.useServerTrend} className="mt-sm min-h-touch-compact items-center justify-center"><Text variant="caption" weight="bold" tone="primary" constrained className="text-center">Use server suggestion</Text></Pressable> : null}
        </View>

        <GlucoseFormFields registerField={form.validationScroll.registerField} form={fields} fieldErrors={fields.fieldErrors} onDateBlur={() => form.blurField("dateInput")} onTimeBlur={() => form.blurField("timeInput")} />

        <View className="mb-lg flex-row flex-wrap gap-md">
          <Pressable accessibilityRole="button" accessibilityLabel="Discard glucose changes" disabled={form.saving || form.deleting} onPress={form.close} className="min-h-button min-w-0 flex-row items-center justify-center gap-sm rounded-md bg-surface-muted px-lg py-md">
            <XIcon size={sizing["icon-sm"]} color={colors.textMuted} /><Text variant="small" weight="bold" tone="muted" constrained className="min-w-0 shrink text-center">Discard</Text>
          </Pressable>
          <View className="min-w-0 flex-1 basis-1/2"><PrimaryButton accessibilityLabel="Save glucose changes" label={form.saving ? "Saving…" : "Save reading"} disabled={form.saving || form.deleting} className="flex-row gap-sm" leadingIcon={<CheckIcon size={sizing["icon-sm"]} color={colors.surface} />} onPress={form.save} /></View>
        </View>
        {fields.error ? <Text accessibilityLiveRegion="polite" variant="body" weight="bold" tone="danger" className="mb-lg">{fields.error}</Text> : null}
        <View className="mb-lg gap-sm">
          <Text variant="small" tone="muted">Source: {form.sourceLabel}</Text>
          <Text variant="small" tone="muted">Created: {form.createdAtLabel}</Text>
          <Text variant="small" tone="muted">Updated: {form.updatedAtLabel}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Delete reading" disabled={form.saving || form.deleting} onPress={form.confirmDelete} className="mt-md min-h-button items-center justify-center rounded-md border border-danger bg-surface px-lg py-md">
          <Text variant="body-lg" weight="extrabold" tone="danger" constrained className="text-center">{form.deleting ? "Deleting…" : "Delete reading"}</Text>
        </Pressable>
      </ScreenContainer>
      <GlucoseFormPickers form={fields} />
    </KeyboardAvoidingView>
  );
}

// The reading's line box plus token padding replaces the fixed 112dp input height.
const readingInputStyle = {
  fontSize: typography.reading.size,
  lineHeight: typography.reading.lineHeight,
  fontWeight: fontWeights[typography.reading.weight]
};
