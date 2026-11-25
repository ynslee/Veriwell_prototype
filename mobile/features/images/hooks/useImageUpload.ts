import { uuid } from "expo";
import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { discardPreparedImage, prepareImage } from "../services/prepareImage";
import type { ImageApi, LocalImage, PreparedImage } from "../types";

export function useImageUpload(image: LocalImage, api: ImageApi, accountId: string) {
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<"idle" | "preparing" | "uploading">("idle");
  const state = useRef<{ active: boolean; controller?: AbortController; prepared?: PreparedImage; id: string; busy: boolean }>({ active: false, id: uuid.v4(), busy: false });
  useEffect(() => {
    const current = state.current;
    current.active = true;
    return () => {
      current.active = false;
      current.controller?.abort();
      if (current.prepared) void discardPreparedImage(current.prepared.uri).catch(() => {});
    };
  }, []);
  const mutation = useMutation({
    mutationKey: ["image-upload", accountId], retry: false, gcTime: 0,
    mutationFn: async () => {
      const current = state.current;
      const controller = new AbortController();
      current.controller = controller;
      setProgress(0); setPhase("preparing");
      try {
        const prepared = current.prepared ?? await prepareImage(image);
        if (!current.active || controller.signal.aborted) {
          await discardPreparedImage(prepared.uri);
          throw new Error("IMAGE_UPLOAD_CANCELLED");
        }
        current.prepared = prepared;
        setPhase("uploading");
        return await api.upload(prepared, current.id, {
          signal: controller.signal,
          onProgress: fraction => { if (current.active && !controller.signal.aborted) setProgress(fraction); }
        });
      } finally {
        current.busy = false;
        if (current.active) setPhase("idle");
      }
    }
  });
  function upload() {
    if (!state.current.active || state.current.busy || mutation.isSuccess) return;
    state.current.busy = true;
    mutation.mutate();
  }
  return { upload, progress, phase, pending: mutation.isPending, image: mutation.data, error: mutation.error };
}
