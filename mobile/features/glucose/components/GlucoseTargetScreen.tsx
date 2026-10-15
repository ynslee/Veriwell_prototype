import { useState } from "react";
import { KeyboardAvoidingView, Platform, Text, TextInput, View } from "react-native";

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
      await saveTarget(next, source, unit);
      router.replace("/settings");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your target. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScreenContainer>
        <Text className="mb-md text-[28px] font-extrabold text-text">Edit glucose target</Text>
        <Text className="text-[15px] leading-[22px] text-text-muted">Choose a lower and upper value. Your range is used for glucose status and charts. You can change it later in Care.</Text>
        <View className="my-xl gap-md rounded-md border border-border bg-surface p-lg">
          <Text className="text-[15px] font-bold text-text">{recommendation.isDemo ? "Suggested starting range (demo)" : "Recommended starting range"}</Text>
          <Text className="text-[24px] font-extrabold text-primary">{formatGlucoseTarget(unit, recommendation.target)}</Text>
          <Text className="text-[15px] leading-[22px] text-text-muted">{recommendation.isDemo
            ? "This prototype suggestion is sample data, not a personalized recommendation."
            : "You can use this suggested range or adjust it."}</Text>
          <PrimaryButton label="Use suggested range" variant="secondary" onPress={useSuggestedRange} disabled={saving} />
        </View>
        <View className="mb-lg gap-sm">
          <Text className="text-[15px] font-bold text-text">Unit</Text>
          <GlucoseUnitSelector value={unit} onChange={changeUnit} />
          <Text className="text-[15px] leading-[22px] text-text-muted">Saving also updates your preferred display unit.</Text>
        </View>
        <View className="flex-row gap-md">
          <View className="mb-lg flex-1 gap-sm">
            <Text className="text-[15px] font-bold text-text">Lower target ({unit})</Text>
            <TextInput accessibilityLabel="Lower glucose target" editable={!saving} inputMode="decimal" keyboardType="decimal-pad" className="min-h-[52px] rounded-md border border-border bg-surface px-md text-[18px] text-text" value={lowInput} onChangeText={(text) => { setLowInput(text); setError(null); }} />
          </View>
          <View className="mb-lg flex-1 gap-sm">
            <Text className="text-[15px] font-bold text-text">Upper target ({unit})</Text>
            <TextInput accessibilityLabel="Upper glucose target" editable={!saving} inputMode="decimal" keyboardType="decimal-pad" className="min-h-[52px] rounded-md border border-border bg-surface px-md text-[18px] text-text" value={highInput} onChangeText={(text) => { setHighInput(text); setError(null); }} />
          </View>
        </View>
        {error ? <Text accessibilityLiveRegion="polite" className="mb-lg text-[15px] text-danger">{error}</Text> : null}
        <PrimaryButton label={saving ? "Saving…" : "Save target"} disabled={saving} onPress={() => { void save(); }} />
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}
