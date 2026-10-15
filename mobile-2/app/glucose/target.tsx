import { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";

import { GlucoseUnitSelector } from "../../features/glucose/components/GlucoseUnitSelector";
import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenContainer } from "../../components/ScreenContainer";
import { colors, radii, spacing } from "../../constants/theme";
import { useGlucose } from "../../features/glucose/hooks/GlucoseProvider";
import type { GlucoseUnit } from "../../features/glucose/types";
import { formatGlucose, formatGlucoseTarget, getGlucoseTarget, parseGlucoseTargetInput } from "../../features/glucose/services/glucose";

export default function GlucoseTargetScreen() {
  const { target, targetSource, preferredUnit, recommendation, saveTarget } = useGlucose();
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
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScreenContainer>
        <Text style={styles.title}>Edit glucose target</Text>
        <Text style={styles.body}>Choose a lower and upper value. Your range is used for glucose status and charts. You can change it later in Care.</Text>
        <View style={styles.card}>
          <Text style={styles.label}>{recommendation.isDemo ? "Suggested starting range (demo)" : "Recommended starting range"}</Text>
          <Text style={styles.range}>{formatGlucoseTarget(unit, recommendation.target)}</Text>
          <Text style={styles.body}>{recommendation.isDemo
            ? "This prototype suggestion is sample data, not a personalized recommendation."
            : "You can use this suggested range or adjust it."}</Text>
          <PrimaryButton label="Use suggested range" variant="secondary" onPress={useSuggestedRange} disabled={saving} />
        </View>
        <View style={styles.group}>
          <Text style={styles.label}>Unit</Text>
          <GlucoseUnitSelector value={unit} onChange={changeUnit} />
          <Text style={styles.body}>Saving also updates your preferred display unit.</Text>
        </View>
        <View style={styles.row}>
          <View style={[styles.group, styles.fill]}>
            <Text style={styles.label}>Lower target ({unit})</Text>
            <TextInput accessibilityLabel="Lower glucose target" editable={!saving} inputMode="decimal" keyboardType="decimal-pad" style={styles.input} value={lowInput} onChangeText={(text) => { setLowInput(text); setError(null); }} />
          </View>
          <View style={[styles.group, styles.fill]}>
            <Text style={styles.label}>Upper target ({unit})</Text>
            <TextInput accessibilityLabel="Upper glucose target" editable={!saving} inputMode="decimal" keyboardType="decimal-pad" style={styles.input} value={highInput} onChangeText={(text) => { setHighInput(text); setError(null); }} />
          </View>
        </View>
        {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
        <PrimaryButton label={saving ? "Saving…" : "Save target"} disabled={saving} onPress={() => { void save(); }} />
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  title: { color: colors.text, fontSize: 28, fontWeight: "800", marginBottom: spacing.md },
  body: { color: colors.textMuted, fontSize: 15, lineHeight: 22 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radii.md, padding: spacing.lg, gap: spacing.md, marginVertical: spacing.xl },
  range: { color: colors.primary, fontSize: 24, fontWeight: "800" },
  group: { gap: spacing.sm, marginBottom: spacing.lg },
  label: { color: colors.text, fontSize: 15, fontWeight: "700" },
  input: { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radii.md, minHeight: 52, fontSize: 18, paddingHorizontal: spacing.md },
  row: { flexDirection: "row", gap: spacing.md },
  error: { color: colors.danger, fontSize: 15, marginBottom: spacing.lg }
});
