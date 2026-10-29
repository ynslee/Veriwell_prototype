// Selection values are domain identifiers; translate their keys when rendering.
export const medicationTypeOptions = [
  { value: "Tablet", labelKey: "medications:types.tabletLabel" },
  { value: "Capsule", labelKey: "medications:types.capsuleLabel" },
  { value: "Liquid", labelKey: "medications:types.liquidLabel" },
  { value: "Injection", labelKey: "medications:types.injectionLabel" },
  { value: "Topical", labelKey: "medications:types.topicalLabel" },
  { value: "Other", labelKey: "medications:types.otherLabel" }
] as const;

export const medicationFrequencyOptions = [
  { value: "Once Daily", labelKey: "medications:frequencies.onceDailyLabel" },
  { value: "Twice Daily", labelKey: "medications:frequencies.twiceDailyLabel" },
  { value: "Three times Daily", labelKey: "medications:frequencies.threeTimesDailyLabel" },
  { value: "Once weekly", labelKey: "medications:frequencies.onceWeeklyLabel" },
  { value: "Custom", labelKey: "medications:frequencies.customLabel" }
] as const;

export const medicationStatusKeys = {
  Taken: { labelKey: "medications:status.takenLabel", actionKey: "medications:status.takenActionLabel" },
  Skipped: { labelKey: "medications:status.skippedLabel", actionKey: "medications:status.skippedActionLabel" },
  Missed: { labelKey: "medications:status.missedLabel", actionKey: "medications:status.missedActionLabel" }
} as const;
