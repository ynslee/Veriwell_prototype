import { useMemo } from "react";
import { useAuth } from "../../auth";
import { appConfig } from "../../../constants/appConfig";
import { createImageApi } from "../services/imageService";

export function useAppImageApi() {
  const { profile, status, getAccessToken, refreshAccessToken } = useAuth();
  const api = useMemo(() => appConfig.apiBaseUrl ? createImageApi({
    baseUrl: appConfig.apiBaseUrl, getAccessToken, refreshAccessToken
  }) : undefined, [getAccessToken, refreshAccessToken]);
  return api && profile && status === "authenticated" ? { api, accountId: profile.id } : undefined;
}
