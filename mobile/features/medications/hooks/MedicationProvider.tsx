import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import { getInitialTodayMedicationDoses } from "../services/medicationService";
import type { TodayMedicationDose } from "../types";

interface MedicationContextValue {
  markDoseTaken: (doseId: string) => void;
  markMedicationTaken: (medicationId: string) => void;
  todayDoses: TodayMedicationDose[];
}

const MedicationContext = createContext<MedicationContextValue | undefined>(undefined);

export function MedicationProvider({ children }: { children: ReactNode }) {
  const [todayDoses, setTodayDoses] = useState<TodayMedicationDose[]>(getInitialTodayMedicationDoses);

  const value = useMemo<MedicationContextValue>(
    () => ({
      markDoseTaken: (doseId) => {
        setTodayDoses((currentDoses) =>
          currentDoses.map((dose) =>
            dose.id === doseId
              ? {
                  ...dose,
                  status: "taken"
                }
              : dose
          )
        );
      },
      markMedicationTaken: (medicationId) => {
        setTodayDoses((currentDoses) => {
          const nextDose = currentDoses.find(
            (dose) => dose.medicationId === medicationId && dose.status !== "taken"
          );

          if (!nextDose) {
            return currentDoses;
          }

          return currentDoses.map((dose) =>
            dose.id === nextDose.id
              ? {
                  ...dose,
                  status: "taken"
                }
              : dose
          );
        });
      },
      todayDoses
    }),
    [todayDoses]
  );

  return <MedicationContext.Provider value={value}>{children}</MedicationContext.Provider>;
}

export function useMedication() {
  const context = useContext(MedicationContext);

  if (!context) {
    throw new Error("useMedication must be used within MedicationProvider");
  }

  return context;
}
