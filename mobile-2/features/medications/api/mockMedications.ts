import { colors } from "../../../constants/theme";

import type { Medication, MedicationScheduleDose, MedicationSearchItem, TodayMedicationDose } from "../types";

export const defaultScheduleDoses: MedicationScheduleDose[] = [
  {
    id: "morning",
    label: "Dose 1",
    time: "08:00",
    quantity: "1 pill",
    tag: "With Breakfast",
    days: ["M", "T", "W", "T", "F", "S", "S"],
    reminderEnabled: true
  },
  {
    id: "evening",
    label: "Daily",
    time: "19:00",
    quantity: "2 pills",
    tag: "With Dinner",
    days: ["M", "T", "W", "T", "F", "S", "S"],
    reminderEnabled: true
  }
];

export const medications: Medication[] = [
  {
    id: "metformin",
    accentColor: colors.primary,
    name: "Metformin 500mg",
    genericName: "Metformin",
    type: "pill",
    strengthAmount: "500",
    strengthUnit: "mg",
    doseLabel: "3 pills",
    schedule: "3 pills - Twice daily",
    frequency: "Twice daily",
    instructions: "Take with food. Avoid alcohol unless your care team says otherwise.",
    startDate: "01.01.2026",
    remindersEnabled: true,
    scheduleDoses: defaultScheduleDoses,
    nextDose: {
      amount: "2 pills",
      time: "8:00 PM"
    }
  },
  {
    id: "insulin",
    accentColor: colors.purple,
    name: "Insulin",
    genericName: "Insulin",
    type: "insulin",
    strengthAmount: "2",
    strengthUnit: "units",
    doseLabel: "2 units",
    schedule: "Dose as directed",
    frequency: "As directed",
    instructions: "Follow your care team's dosing guidance and rotate injection sites.",
    startDate: "01.01.2026",
    remindersEnabled: true,
    scheduleDoses: [
      {
        id: "morning",
        label: "Dose 1",
        time: "09:00",
        quantity: "2 units",
        tag: "Morning",
        days: ["M", "T", "W", "T", "F", "S", "S"],
        reminderEnabled: true
      }
    ],
    nextDose: {
      amount: "2 units",
      time: "9:00 AM"
    }
  }
];

export const medicationSearchItems: MedicationSearchItem[] = [
  {
    id: "metformin-manual",
    name: "Metformin",
    source: "manual"
  },
  {
    id: "insulin-manual",
    name: "Insulin",
    source: "manual"
  },
  {
    id: "listed-manual",
    name: "Listed med",
    source: "manual"
  },
  {
    id: "amlodipine",
    name: "Amlodipine",
    source: "listed"
  },
  {
    id: "tomato",
    name: "Tomato",
    source: "listed"
  },
  {
    id: "lisinopril",
    name: "Lisinopril",
    source: "listed"
  }
];

export const todayMedicationDoses: TodayMedicationDose[] = [
  {
    id: "metformin-morning",
    medicationId: "metformin",
    name: "Metformin 500mg",
    dose: "1 pill",
    time: "8:00 AM",
    status: "taken"
  },
  {
    id: "insulin-morning",
    medicationId: "insulin",
    name: "Insulin",
    dose: "2 units",
    time: "9:00 AM",
    status: "taken"
  },
  {
    id: "metformin-evening",
    medicationId: "metformin",
    name: "Metformin 500mg",
    dose: "2 pills",
    time: "8:00 PM",
    status: "scheduled"
  }
];

export function getMedicationById(id?: string) {
  return medications.find((medication) => medication.id === id);
}

export function getTodayDosesForMedication(id?: string) {
  return todayMedicationDoses.filter((dose) => dose.medicationId === id);
}
