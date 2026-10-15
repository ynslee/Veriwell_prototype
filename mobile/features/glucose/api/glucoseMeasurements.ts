import type { GlucoseMeasurement } from "../types";

export type NewGlucoseMeasurement = Omit<GlucoseMeasurement, "id">;
export type GlucoseMeasurementChanges = Partial<NewGlucoseMeasurement>;

/**
 * Backend boundary for the glucose measurement vertical slice.
 * Implementations must scope every operation to the identified user.
 */
export interface GlucoseMeasurementsBackend {
  list: (userId: string) => Promise<GlucoseMeasurement[]>;
  create: (userId: string, measurement: NewGlucoseMeasurement) => Promise<GlucoseMeasurement>;
  update: (
    userId: string,
    measurementId: string,
    changes: GlucoseMeasurementChanges
  ) => Promise<GlucoseMeasurement>;
  remove: (userId: string, measurementId: string) => Promise<void>;
}
