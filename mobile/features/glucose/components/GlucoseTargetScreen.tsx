import { useState } from "react";
import { KeyboardAvoidingView, Platform, TextInput, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { fontScaling, typography } from "../../../constants/tokens";

import { GlucoseUnitSelector } from "./GlucoseUnitSelector";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { ScreenContainer } from "../../../components/ScreenContainer";
import { useGlucose } from "../hooks/GlucoseProvider";
import { useGlucoseNavigation, useGlucoseView } from "../hooks/useGlucoseView";
import type { GlucoseUnit } from "../types";

export function GlucoseTargetScreen() {
  const { target, targetSource, preferredUnit, recommendation, saveTarget } = useGlucose();
  const router = useGlucoseNavigation();
  const { formatGlucose, formatGlucoseTarget, getGlucoseTarget, parseGlucoseTargetInput } = useGlucoseView();
  const [baseTarget, setBaseTarget] = useState(target);
  const [baseSource, setBaseSource] = useState(targetSource);
  const [unit, setUnit] = useState(preferredUnit);
  const initial = getGlucoseTarget(unit, target);
  const [lowInput, setLowInput] = useState(() => formatGlucose(initial.low, unit));
  const [highInput, setHighInput] = useState(() => formatGlucose(initial.high, unit));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const changeUnit = (next: GlucoseUnit) => {
    if (next === unit) return;
    const draft = parseGlucoseTargetInput(lowInput, highInput, unit, baseTarget);
    if (!draft) {
      setError("Enter a valid range before changing units.");
      return;
    }
    const displayed = getGlucoseTarget(next, draft);
    const changed = draft.low !== baseTarget.low || draft.high !== baseTarget.high;
    setBaseTarget(draft);
    if (changed) setBaseSource("user");
    setLowInput(formatGlucose(displayed.low, next));
    setHighInput(formatGlucose(displayed.high, next));
    setUnit(next);
    setError(null);
  };

  const useSuggestedRange = () => {
    const displayed = getGlucoseTarget(unit, recommendation.target);
    setBaseTarget(recommendation.target);
    setBaseSource("recommended");
    setLowInput(formatGlucose(displayed.low, unit));
    setHighInput(formatGlucose(displayed.high, unit));
    setError(null);
  };

  const save = async () => {
    const next = parseGlucoseTargetInput(lowInput, highInput, unit, baseTarget);
    if (!next) {
      setError("Enter positive numbers, with the lower target below the upper target.");
      return;
    }
    const source = next.low === baseTarget.low && next.high === baseTarget.high ? baseSource : "user";
    setSaving(true);
    setError(null);
    try {
      await saveTarget(next, source);
      router.replace("/settings");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your target. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScreenContainer maxWidth="form" edges={["right", "bottom", "left"]}>
        <Text variant="page-title" className="mb-md">Edit glucose target</Text>
        <Text variant="body" tone="muted">Choose a lower and upper value. Your range is used for glucose status and charts. You can change it later in Care.</Text>
        <View className="my-xl gap-md rounded-md border border-border bg-surface p-lg">
          <Text variant="body" weight="bold">{recommendation.isDemo ? "Suggested starting range (demo)" : "Recommended starting range"}</Text>
          <Text variant="dialog-title" weight="extrabold" tone="primary">{formatGlucoseTarget(unit, recommendation.target)}</Text>
          <Text variant="body" tone="muted">{recommendation.isDemo
            ? "This prototype suggestion is sample data, not a personalized recommendation."
            : "You can use this suggested range or adjust it."}</Text>
          <PrimaryButton label="Use suggested range" variant="secondary" onPress={useSuggestedRange} disabled={saving} />
        </View>
        <View className="mb-lg gap-sm">
          <Text variant="body" weight="bold">Unit</Text>
          <GlucoseUnitSelector value={unit} onChange={changeUnit} />
          <Text variant="body" tone="muted">This unit applies only to the target editor. Change your display unit in Settings.</Text>
        </View>
        <View className="flex-row flex-wrap items-end gap-md">
          <View className="mb-lg min-w-0 flex-1 gap-sm">
            <Text variant="body" weight="bold">Lower target ({unit})</Text>
            <TextInput accessibilityLabel="Lower glucose target" editable={!saving} inputMode="decimal" keyboardType="decimal-pad" allowFontScaling maxFontSizeMultiplier={fontScaling.constrainedMax} className="min-h-input rounded-md border border-border bg-surface px-md py-sm text-text" style={targetInputStyle} value={lowInput} onChangeText={(text) => { setLowInput(text); setError(null); }} />
          </View>
          <View className="mb-lg min-w-0 flex-1 gap-sm">
            <Text variant="body" weight="bold">Upper target ({unit})</Text>
            <TextInput accessibilityLabel="Upper glucose target" editable={!saving} inputMode="decimal" keyboardType="decimal-pad" allowFontScaling maxFontSizeMultiplier={fontScaling.constrainedMax} className="min-h-input rounded-md border border-border bg-surface px-md py-sm text-text" style={targetInputStyle} value={highInput} onChangeText={(text) => { setHighInput(text); setError(null); }} />
          </View>
        </View>
        {error ? <Text accessibilityLiveRegion="polite" variant="body" tone="danger" className="mb-lg">{error}</Text> : null}
        <PrimaryButton label={saving ? "Saving…" : "Save target"} disabled={saving} onPress={() => { void save(); }} />
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

const targetInputStyle = {
  fontSize: typography["section-title"].size,
  lineHeight: typography["section-title"].lineHeight
};
