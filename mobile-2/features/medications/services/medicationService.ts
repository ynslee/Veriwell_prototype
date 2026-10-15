import { medications, todayMedicationDoses } from "../api/mockMedications";

export function getInitialTodayMedicationDoses() {
  return todayMedicationDoses;
}

export function getMedicationById(id?: string) {
  return medications.find((medication) => medication.id === id);
}

export function getTodayDosesForMedication(id?: string) {
  return todayMedicationDoses.filter((dose) => dose.medicationId === id);
}
