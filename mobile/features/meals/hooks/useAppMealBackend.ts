import { useAuth } from "../../auth";
import { appConfig } from "../../../constants/appConfig";
import { useMealBackend } from "./useMeals";

export function useAppMealBackend(requestedAccountId?: string) {
  const { profile, status, getAccessToken, refreshAccessToken } = useAuth();
  const accountId = requestedAccountId ?? profile?.id;
  const authenticated = status === "authenticated" && profile?.id === accountId;
  return useMealBackend(appConfig.useMocks || authenticated ? accountId : undefined,
    appConfig.apiBaseUrl ? { baseUrl: appConfig.apiBaseUrl, getAccessToken, refreshAccessToken } : undefined);
}
