import type { GlucoseMeasurement, NewGlucoseMeasurement, GlucoseMeasurementChanges } from "../types";

export type { NewGlucoseMeasurement, GlucoseMeasurementChanges } from "../types";

/**
 * Service-facing backend port for glucose measurements. The authenticated
 * server derives ownership from the bearer token, so user IDs are not passed
 * as request arguments. A service/adapter maps app models to API DTOs.
 */
export interface GlucoseMeasurementsBackend {
  list: () => Promise<GlucoseMeasurement[]>;
  create: (measurement: NewGlucoseMeasurement) => Promise<GlucoseMeasurement>;
  update: (
    measurementId: string,
    changes: GlucoseMeasurementChanges
  ) => Promise<GlucoseMeasurement>;
  remove: (measurementId: string) => Promise<void>;
}

/** The authenticated adapter must compare an earlier reading from the requested local day,
 * exclude measurementId itself, and return null when no suitable reading exists.
 * Trend thresholds are owned by the server, not the frontend.
 */
export type GlucoseTrendBackend = (
  request: import("../types").GlucoseTrendRequest
) => Promise<import("../types").GlucoseTrendSuggestion>;
