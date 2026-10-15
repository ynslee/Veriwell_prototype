import {
  defaultScheduleDoses,
  medicationSearchItems,
  medications,
  todayMedicationDoses
} from "../api/mockMedications";

export function getDefaultScheduleDoses() {
  return defaultScheduleDoses;
}

export function getMedicationSearchItems() {
  return medicationSearchItems;
}

export function getMedications() {
  return medications;
}

export function getInitialTodayMedicationDoses() {
  return todayMedicationDoses;
}

export function getMedicationById(id?: string) {
  return medications.find((medication) => medication.id === id);
}

export function getTodayDosesForMedication(id?: string) {
  return todayMedicationDoses.filter((dose) => dose.medicationId === id);
}
