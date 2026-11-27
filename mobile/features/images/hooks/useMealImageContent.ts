import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../auth";
import { appConfig } from "../../../constants/appConfig";
import { createImageContentApi } from "../services/imageService";
import type { ImageContent, ImageContentApi } from "../types";

export function useAppImageContent() {
  const { status, profile, getAccessToken, refreshAccessToken } = useAuth();
  const api = useMemo(() => appConfig.apiBaseUrl ? createImageContentApi({
    baseUrl: appConfig.apiBaseUrl, getAccessToken, refreshAccessToken
  }) : undefined, [getAccessToken, refreshAccessToken]);
  return api && profile && status === "authenticated" ? { api, accountId: profile.id } : undefined;
}

export function useMealImageContent(id: string, api: ImageContentApi) {
  const [attempt, setAttempt] = useState(0);
  const request = useMemo(() => ({ id, api, attempt }), [id, api, attempt]);
  const [result, setResult] = useState<{ request: typeof request; uri?: string; error?: boolean }>();
  useEffect(() => {
    const controller = new AbortController();
    let content: ImageContent | undefined;
    void request.api.load(request.id, controller.signal).then(async loaded => {
      if (controller.signal.aborted) { await loaded.release(); return; }
      content = loaded;
      setResult({ request, uri: loaded.uri });
    }).catch(() => { if (!controller.signal.aborted) setResult({ request, error: true }); });
    return () => {
      controller.abort();
      if (content) void content.release().catch(() => {});
    };
  }, [request]);
  const current = result?.request === request ? result : undefined;
  return { uri: current?.uri, error: current?.error, retry: () => setAttempt(value => value + 1), reportDecodeError: () => setResult({ request, error: true }) };
}
