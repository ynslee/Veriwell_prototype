import { t } from "i18next";
import { useRef, useState } from "react";
import { Keyboard } from "react-native";

import { cleanGlucoseTagName, filterGlucoseTagOptions, glucoseTagKey, validateGlucoseTagName } from "../services/glucoseTags";
import type { GlucoseTag, GlucoseTagOption } from "../types";

export interface GlucoseTagPickerProps {
  availableTags: GlucoseTagOption[];
  selectedTags: string[];
  onCreate: (name: string) => GlucoseTag | Promise<GlucoseTag>;
  onRename: (id: string, name: string) => GlucoseTag;
  onDelete: (id: string) => void;
  onApply: (tags: string[]) => void;
  onClose: () => void;
}

type TagDialog =
  | { kind: "create"; name: string }
  | { kind: "edit" | "rename"; id: string; name: string }
  | { kind: "delete" | "blocked"; id: string };

export function useGlucoseTagPicker(props: GlucoseTagPickerProps) {
  const { availableTags, selectedTags: initialTags } = props;
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState(() => availableTags.filter((tag) => initialTags.some((name) => glucoseTagKey(name) === glucoseTagKey(tag.name))).map((tag) => tag.id));
  const [dialog, setDialog] = useState<TagDialog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const createPending = useRef(false);
  const selectedTags = selectedIds.flatMap((id) => {
    const tag = availableTags.find((tag) => tag.id === id);
    return tag ? [tag.name] : [];
  });
  const results = filterGlucoseTagOptions(availableTags, query);
  const dialogTag = dialog && "id" in dialog ? availableTags.find((tag) => tag.id === dialog.id) : undefined;
  const cancelDialog = () => {
    if (createPending.current) return;
    setError(null);
    setDialog((current) => current?.kind === "rename" ? { ...current, kind: "edit" } : null);
  };
  const openDialog = (next: TagDialog) => { setError(null); setDialog(next); };
  const handleError = (caught: unknown) => setError(caught instanceof Error ? caught.message : t("glucose:tags.updateError"));
  return {
    query, dialog, dialogTag, error, creating,
    results: results.map((tag) => ({ ...tag, label: tag.name, checked: selectedIds.includes(tag.id), usageLabel: tag.usageCount ? t("glucose:tags.usage", { count: tag.usageCount }) : t("glucose:tags.unusedLabel") })),
    resultsLabel: query.trim() ? t("glucose:tags.matches", { count: results.length }) : t("glucose:tags.allLabel"),
    selectedLabel: t("glucose:tags.selected", { count: selectedTags.length }),
    createName: cleanGlucoseTagName(query),
    canCreate: Boolean(cleanGlucoseTagName(query)) && !availableTags.some((tag) => glucoseTagKey(tag.name) === glucoseTagKey(query)),
    changeQuery: (value: string) => { setQuery(value); setError(null); },
    clearQuery: () => { setQuery(""); setError(null); },
    toggleTag: (id: string) => setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]),
    applySelection: () => props.onApply(selectedTags),
    close: () => { if (!createPending.current) props.onClose(); },
    dismiss: () => { if (createPending.current) return; if (dialog) cancelDialog(); else props.onClose(); },
    cancelDialog,
    beginCreate: () => {
      try {
        const name = validateGlucoseTagName(query, availableTags);
        Keyboard.dismiss();
        openDialog({ kind: "create", name });
      } catch (caught) { handleError(caught); }
    },
    confirmCreate: async () => {
      if (dialog?.kind !== "create" || createPending.current) return;
      createPending.current = true;
      setCreating(true);
      try {
        const tag = await props.onCreate(dialog.name);
        setSelectedIds((current) => [...current, tag.id]);
        setQuery("");
        setError(null);
        setDialog(null);
      } catch (caught) { handleError(caught); }
      finally { createPending.current = false; setCreating(false); }
    },
    beginEdit: (id: string) => {
      const tag = availableTags.find((tag) => tag.id === id);
      if (tag) openDialog({ kind: "edit", id, name: tag.name });
    },
    changeName: (name: string) => {
      setError(null);
      setDialog((current) => current?.kind === "edit" ? { ...current, name } : current);
    },
    reviewRename: () => {
      if (dialog?.kind !== "edit") return;
      try {
        const name = validateGlucoseTagName(dialog.name, availableTags, dialog.id);
        Keyboard.dismiss();
        openDialog({ ...dialog, kind: "rename", name });
      } catch (caught) { handleError(caught); }
    },
    confirmRename: () => {
      if (dialog?.kind !== "rename") return;
      try {
        props.onRename(dialog.id, dialog.name);
        setQuery("");
        setError(null);
        setDialog(null);
      } catch (caught) { handleError(caught); }
    },
    beginDelete: (id: string) => {
      const tag = availableTags.find((tag) => tag.id === id);
      if (tag) {
        Keyboard.dismiss();
        openDialog({ kind: tag.usageCount ? "blocked" : "delete", id });
      }
    },
    confirmDelete: () => {
      if (dialog?.kind !== "delete") return;
      try {
        props.onDelete(dialog.id);
        setSelectedIds((current) => current.filter((id) => id !== dialog.id));
        setError(null);
        setDialog(null);
      } catch (caught) { handleError(caught); }
    }
  };
}

export type GlucoseTagPickerView = ReturnType<typeof useGlucoseTagPicker>;
