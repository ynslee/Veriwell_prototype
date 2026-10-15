import { useLocalSearchParams, useRouter } from "expo-router";

import {
  getDefaultScheduleDoses,
  getMedicationById,
  getMedicationSearchItems,
  getMedications
} from "../services/medicationService";

export function useMedicationCatalog() {
  return {
    defaultScheduleDoses: getDefaultScheduleDoses(),
    getMedicationById,
    medicationSearchItems: getMedicationSearchItems(),
    medications: getMedications()
  };
}

export function useMedicationNavigation() {
  return useRouter();
}

export function useMedicationRouteParams<T>() {
  return useLocalSearchParams() as T;
}
