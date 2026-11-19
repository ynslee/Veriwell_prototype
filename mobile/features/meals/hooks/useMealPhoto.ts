import { useEffect, useRef, useState } from "react";
import { discardMealPhoto, hasInterruptedMealPhoto, openMealCameraSettings, pickMealPhoto } from "../services/mealPhotos";
import type { LocalMealPhoto, MealPhotoIssue } from "../editorTypes";

export function useMealPhoto(onSelected: () => void) {
  const [photo, setPhoto] = useState<LocalMealPhoto | null>(null);
  const [pending, setPending] = useState(true);
  const [issue, setIssue] = useState<MealPhotoIssue>(null);
  const current = useRef<LocalMealPhoto | null>(null);
  const capture = useRef<AbortController | null>(null);
  const mounted = useRef(false), busy = useRef(false), revision = useRef(0);
  const selected = useRef(onSelected);
  useEffect(() => { selected.current = onSelected; });
  const discard = (asset: LocalMealPhoto | null) => { if (asset) void discardMealPhoto(asset).catch(() => {}); };
  useEffect(() => {
    const sequence = revision;
    mounted.current = true;
    const generation = ++revision.current;
    busy.current = true;
    void hasInterruptedMealPhoto().then(interrupted => {
      if (mounted.current && revision.current === generation && interrupted) setIssue("interrupted");
    }).catch(() => {}).finally(() => { if (revision.current === generation) { busy.current = false; if (mounted.current) setPending(false); } });
    return () => { mounted.current = false; sequence.current++; capture.current?.abort(); busy.current = false; discard(current.current); current.current = null; };
  }, []);
  async function choose(source: LocalMealPhoto["source"]) {
    if (busy.current || !mounted.current) return;
    busy.current = true;
    const generation = ++revision.current;
    const controller = new AbortController(); capture.current = controller;
    setPending(true); setIssue(null);
    try {
      const result = await pickMealPhoto(source, controller.signal);
      if (!mounted.current || revision.current !== generation) {
        if (result.status === "selected") discard(result.photo);
        return;
      }
      if (result.status === "selected") {
        const previous = current.current;
        current.current = result.photo; setPhoto(result.photo);
        if (previous?.uri !== result.photo.uri) discard(previous);
        selected.current();
      } else if (result.status !== "cancelled") setIssue(result.status);
    } catch { if (mounted.current && revision.current === generation) setIssue("error"); }
    finally {
      if (revision.current === generation) { capture.current = null; busy.current = false; if (mounted.current) setPending(false); }
    }
  }
  function remove() {
    revision.current++; capture.current?.abort(); capture.current = null; busy.current = false; setPending(false); setIssue(null);
    discard(current.current); current.current = null; setPhoto(null);
  }
  function cancelPending() { revision.current++; capture.current?.abort(); capture.current = null; busy.current = false; setPending(false); setIssue(previous => previous === "interrupted" ? previous : null); }
  async function settings() {
    try { await openMealCameraSettings(); }
    catch { if (mounted.current) setIssue("error"); }
  }
  return { photo, pending, issue, choose, remove, cancelPending, settings, reportPreviewError: (uri: string) => { if (mounted.current && current.current?.uri === uri) setIssue("error"); } };
}
