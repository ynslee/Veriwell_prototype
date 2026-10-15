import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type PropsWithChildren
} from "react";

import { mockGlucoseMeasurements } from "../../fixtures/mockGlucose";
import type { GlucoseMeasurement } from "../../types/glucose";
import { sortMeasurements } from "../../utils/glucose";

type NewGlucoseMeasurement = Omit<GlucoseMeasurement, "id">;

interface GlucoseState {
  measurements: GlucoseMeasurement[];
  latestMeasurement: GlucoseMeasurement | null;
  addMeasurement: (measurement: NewGlucoseMeasurement) => GlucoseMeasurement;
}

const GlucoseContext = createContext<GlucoseState | null>(null);

function createMeasurementId(): string {
  return `glucose-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function GlucoseProvider({ children }: PropsWithChildren) {
  const [measurements, setMeasurements] = useState<GlucoseMeasurement[]>(() =>
    sortMeasurements(mockGlucoseMeasurements)
  );

  const addMeasurement = useCallback((measurement: NewGlucoseMeasurement) => {
    const nextMeasurement: GlucoseMeasurement = {
      id: createMeasurementId(),
      ...measurement
    };

    setMeasurements((currentMeasurements) =>
      sortMeasurements([nextMeasurement, ...currentMeasurements])
    );

    return nextMeasurement;
  }, []);

  const value = useMemo<GlucoseState>(() => {
    const sortedMeasurements = sortMeasurements(measurements);

    return {
      measurements: sortedMeasurements,
      latestMeasurement: sortedMeasurements[0] ?? null,
      addMeasurement
    };
  }, [addMeasurement, measurements]);

  return (
    <GlucoseContext.Provider value={value}>{children}</GlucoseContext.Provider>
  );
}

export function useGlucose() {
  const context = useContext(GlucoseContext);

  if (!context) {
    throw new Error("useGlucose must be used within GlucoseProvider");
  }

  return context;
}
