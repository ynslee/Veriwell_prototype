import { View } from "react-native";
import { Text } from "../../../components/ui/Text";

import type { MedicationScheduleDose } from "../types";

import { FormField, ToggleRow } from "./MedicationForm";

interface StepHeaderProps {
  number: string;
  title: string;
}

export function StepHeader({ number, title }: StepHeaderProps) {
  return (
    <View className="mb-md flex-row items-center gap-md">
      <View className="min-h-icon-hero min-w-icon-hero shrink-0 items-center justify-center rounded-full bg-surface-muted px-sm py-xs">
        <Text variant="body" weight="black" tone="primary" constrained>{number}</Text>
      </View>
      <Text variant="small" weight="black" className="min-w-0 flex-1">{title}</Text>
    </View>
  );
}

interface ScheduleDoseCardProps {
  dose: MedicationScheduleDose;
  index: number;
  onQuantityChange: (value: string) => void;
  onReminderToggle: () => void;
  onTagChange: (value: string) => void;
  onTimeChange: (value: string) => void;
  strengthHint: string;
}

export function ScheduleDoseCard({
  dose,
  index,
  onQuantityChange,
  onReminderToggle,
  onTagChange,
  onTimeChange,
  strengthHint
}: ScheduleDoseCardProps) {
  return (
    <View className="mb-lg gap-0 rounded-md border border-border bg-surface-muted p-md">
      <Text variant="body" weight="black" tone="primary" className="mb-sm">{dose.label || `Dose ${index + 1}`}</Text>
      <Text variant="caption" weight="extrabold" className="mb-sm">Repeats on *</Text>
      <View className="mb-md flex-row flex-wrap gap-xs">
        {dose.days.map((day, dayIndex) => (
          <View key={`${day}-${dayIndex}`} className="min-h-icon-md min-w-icon-md items-center justify-center rounded-full bg-primary px-xs py-xs">
            <Text variant="caption" weight="black" tone="inverse" constrained>{day}</Text>
          </View>
        ))}
      </View>

      <View className="flex-row flex-wrap items-end gap-md">
        <View className="min-w-0 flex-1 basis-1/3">
          <FormField time label="Time *" onChangeText={onTimeChange} value={dose.time} />
        </View>
        <View className="min-w-0 flex-1 basis-1/3">
          <FormField label="Tag (Optional)" onChangeText={onTagChange} value={dose.tag} />
        </View>
      </View>
      <FormField
        helper={strengthHint}
        label="Dose Quantity *"
        onChangeText={onQuantityChange}
        placeholder="Type amount"
        value={dose.quantity}
      />
      <ToggleRow
        enabled={dose.reminderEnabled}
        label="Send reminder notification"
        onPress={onReminderToggle}
      />
    </View>
  );
}
