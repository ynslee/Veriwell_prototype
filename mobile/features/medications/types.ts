export type MedicationType = "pill" | "insulin";

export type MedicationStatus = "taken" | "scheduled" | "skipped" | "missed";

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
