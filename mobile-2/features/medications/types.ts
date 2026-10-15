export type MedicationType = "pill" | "insulin";

export type MedicationStatus = "taken" | "scheduled" | "skipped" | "missed";

export type MedicationSearchSource = "manual" | "listed";

export interface MedicationScheduleDose {
  id: string;
  label: string;
  time: string;
  quantity: string;
  tag: string;
  days: string[];
  reminderEnabled: boolean;
}

export interface Medication {
  id: string;
  accentColor: string;
  name: string;
  genericName: string;
  type: MedicationType;
  strengthAmount: string;
  strengthUnit: string;
  doseLabel: string;
  schedule: string;
  frequency: string;
  instructions: string;
  startDate: string;
  endDate?: string;
  remindersEnabled: boolean;
  scheduleDoses: MedicationScheduleDose[];
  nextDose: {
    amount: string;
    time: string;
  };
}

export interface TodayMedicationDose {
  id: string;
  medicationId: string;
  name: string;
  dose: string;
  time: string;
  status: MedicationStatus;
}

export interface MedicationSearchItem {
  id: string;
  name: string;
  source: MedicationSearchSource;
}
