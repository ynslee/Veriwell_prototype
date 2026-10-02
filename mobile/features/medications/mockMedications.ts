import { colors } from "../../constants/theme";

import type { Medication, TodayMedicationDose } from "./types";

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
    nextDose: {
      amount: "2 units",
      time: "9:00 AM"
    }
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
