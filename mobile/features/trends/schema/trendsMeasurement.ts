import { z } from "zod";

/** Reject malformed mock records before calculating descriptive statistics. */
export const trendsMeasurementSchema = z.object({
  id: z.string().min(1),
  value: z.number().positive(),
  unit: z.enum(["mg/dL", "mmol/L"]),
  measuredAt: z.iso.datetime({ offset: true })
});
