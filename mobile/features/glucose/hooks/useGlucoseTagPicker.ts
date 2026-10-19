import { useState } from "react";
import { Keyboard } from "react-native";

import { cleanGlucoseTagName, filterGlucoseTagOptions, glucoseTagKey, validateGlucoseTagName } from "../services/glucoseTags";
import type { GlucoseTag, GlucoseTagOption } from "../types";

export interface GlucoseTagPickerProps {
  availableTags: GlucoseTagOption[];
  selectedTags: string[];
  onCreate: (name: string) => GlucoseTag;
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
  const selectedTags = selectedIds.flatMap((id) => {
    const tag = availableTags.find((tag) => tag.id === id);
    return tag ? [tag.name] : [];
  });
  const results = filterGlucoseTagOptions(availableTags, query);
  const dialogTag = dialog && "id" in dialog ? availableTags.find((tag) => tag.id === dialog.id) : undefined;
  const cancelDialog = () => {
    setError(null);
    setDialog((current) => current?.kind === "rename" ? { ...current, kind: "edit" } : null);
  };
  const openDialog = (next: TagDialog) => { setError(null); setDialog(next); };
  const handleError = (caught: unknown) => setError(caught instanceof Error ? caught.message : "Could not update this tag.");
  return {
    query, dialog, dialogTag, error,
    results: results.map((tag) => ({ ...tag, label: tag.name, checked: selectedIds.includes(tag.id), usageLabel: tag.usageCount ? `Used in ${tag.usageCount} saved ${tag.usageCount === 1 ? "reading" : "readings"}` : "Not used yet" })),
    resultsLabel: query.trim() ? `${results.length} ${results.length === 1 ? "match" : "matches"}` : "All tags",
    selectedLabel: selectedTags.length === 1 ? "1 tag selected" : `${selectedTags.length} tags selected`,
    createName: cleanGlucoseTagName(query),
    canCreate: Boolean(cleanGlucoseTagName(query)) && !availableTags.some((tag) => glucoseTagKey(tag.name) === glucoseTagKey(query)),
    changeQuery: (value: string) => { setQuery(value); setError(null); },
    clearQuery: () => { setQuery(""); setError(null); },
    toggleTag: (id: string) => setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]),
    applySelection: () => props.onApply(selectedTags),
    close: props.onClose,
    dismiss: () => { if (dialog) cancelDialog(); else props.onClose(); },
    cancelDialog,
    beginCreate: () => {
      try {
        const name = validateGlucoseTagName(query, availableTags);
        Keyboard.dismiss();
        openDialog({ kind: "create", name });
      } catch (caught) { handleError(caught); }
    },
    confirmCreate: () => {
      if (dialog?.kind !== "create") return;
      try {
        const tag = props.onCreate(dialog.name);
        setSelectedIds((current) => [...current, tag.id]);
        setQuery("");
        setError(null);
        setDialog(null);
      } catch (caught) { handleError(caught); }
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
