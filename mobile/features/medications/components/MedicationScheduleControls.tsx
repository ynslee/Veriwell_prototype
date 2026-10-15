import { Text, View } from "react-native";

import type { MedicationScheduleDose } from "../types";

import { FormField, ToggleRow } from "./MedicationForm";

interface StepHeaderProps {
  number: string;
  title: string;
}

export function StepHeader({ number, title }: StepHeaderProps) {
  return (
    <View className="mb-md flex-row items-center gap-md">
      <View className="h-[36px] w-[36px] items-center justify-center rounded-[18px] bg-surface-muted">
        <Text className="text-[15px] font-black text-primary">{number}</Text>
      </View>
      <Text className="text-base font-black text-text">{title}</Text>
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
      <Text className="mb-sm text-[15px] font-black text-primary">{dose.label || `Dose ${index + 1}`}</Text>
      <Text className="mb-sm text-[13px] font-extrabold text-text">Repeats on *</Text>
      <View className="mb-md flex-row flex-wrap gap-xs">
        {dose.days.map((day, dayIndex) => (
          <View key={`${day}-${dayIndex}`} className="h-[24px] w-[24px] items-center justify-center rounded-[12px] bg-primary">
            <Text className="text-[11px] font-black text-surface">{day}</Text>
          </View>
        ))}
      </View>

      <View className="flex-row gap-md">
        <View className="flex-1">
          <FormField label="Time *" onChangeText={onTimeChange} value={dose.time} />
        </View>
        <View className="flex-1">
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
