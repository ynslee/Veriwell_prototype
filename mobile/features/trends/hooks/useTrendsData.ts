import { useState } from "react";
import { getTrendsDemoMeasurements } from "../services/trends";

export function useTrendsData() {
  const [measurements] = useState(getTrendsDemoMeasurements);
  return measurements;
}
