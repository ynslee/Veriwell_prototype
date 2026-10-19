import { useMemo } from "react";
import { createApiGlucoseSubmission } from "../services/glucoseSubmission";

/** Connects the submission service to the session supplied by app composition. */
export function useGlucoseSubmission(
  getAccessToken: () => Promise<string | null>,
  refreshAccessToken: () => Promise<string | null>
) {
  const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  return useMemo(
    () => baseUrl ? createApiGlucoseSubmission(baseUrl, getAccessToken, refreshAccessToken) : undefined,
    [baseUrl, getAccessToken, refreshAccessToken]
  );
}
