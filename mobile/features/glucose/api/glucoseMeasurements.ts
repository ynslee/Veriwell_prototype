import type { GlucoseMeasurement, NewGlucoseMeasurement, GlucoseMeasurementChanges } from "../types";

export type { NewGlucoseMeasurement, GlucoseMeasurementChanges } from "../types";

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

/** The authenticated adapter must compare an earlier reading from the requested local day,
 * exclude measurementId itself, and return null when no suitable reading exists.
 * Trend thresholds are owned by the server, not the frontend.
 */
export type GlucoseTrendBackend = (
  request: import("../types").GlucoseTrendRequest
) => Promise<import("../types").GlucoseTrendSuggestion>;
