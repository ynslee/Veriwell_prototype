import { useEffect, useState } from "react";

import { useGlucose } from "./GlucoseProvider";
import { glucoseTagKey } from "../services/glucoseTags";
import type { GlucoseContext, GlucoseFormDraft } from "../types";
import { getGlucoseContextLabels, glucoseContextOptions, normalizeGlucoseTags } from "../services/glucose";
import { toggleGlucoseFormTag } from "../services/glucoseForm";

const QUICK_TAG_LIMIT = 7;

export function useGlucoseFormFields(initialize: () => GlucoseFormDraft) {
  const [initial] = useState(initialize);
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);
  const { tags, tagsLoading, tagsError, refreshTags, createTag, renameTag, deleteTag, isRemote } = useGlucose();
  useEffect(() => { if (isRemote) void refreshTags(); }, [isRemote, refreshTags]);
  const [notesOpen, setNotesOpen] = useState(false);
  const [picker, setPicker] = useState<"date" | "time" | null>(null);
  const change = <K extends keyof GlucoseFormDraft>(field: K, value: GlucoseFormDraft[K]) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setError(null);
  };
  return {
    initial, draft, setDraft, error, setError, canManageTags: !isRemote,
    tagsLoading, tagsError, refreshTags,
    contextOptions: glucoseContextOptions.map((value) => ({ value, label: getGlucoseContextLabels()[value], selected: draft.context === value })),
    tagOptions: tags.filter((tag, index) => index < QUICK_TAG_LIMIT || draft.tags.some((name) => glucoseTagKey(name) === glucoseTagKey(tag.name))).map((tag) => ({
      label: tag.name, selected: draft.tags.some((name) => glucoseTagKey(name) === glucoseTagKey(tag.name))
    })),
    tagsForSave: normalizeGlucoseTags(draft.tags),
    tagCatalog: tags,
    createTag,
    renameTag: (id: string, name: string) => {
      const previous = tags.find((tag) => tag.id === id);
      const renamed = renameTag(id, name);
      if (previous) setDraft((current) => ({ ...current, tags: normalizeGlucoseTags(current.tags.map((tag) => glucoseTagKey(tag) === glucoseTagKey(previous.name) ? renamed.name : tag)) }));
      return renamed;
    },
    deleteTag: (id: string) => {
      const previous = tags.find((tag) => tag.id === id);
      deleteTag(id);
      if (previous) setDraft((current) => ({ ...current, tags: current.tags.filter((tag) => glucoseTagKey(tag) !== glucoseTagKey(previous.name)) }));
    },
    tagPickerOpen, notesOpen, picker, hasNote: Boolean(draft.noteInput.trim()),
    changeValue: (value: string) => change("valueInput", value),
    changeContext: (value: GlucoseContext) => change("context", value),
    changeDate: (value: string) => change("dateInput", value),
    changeTime: (value: string) => change("timeInput", value),
    changeNote: (value: string) => setDraft((current) => ({ ...current, noteInput: value })),
    toggleTag: (tag: string) => setDraft((current) => ({ ...current, tags: toggleGlucoseFormTag(current.tags, tag) })),
    openTagPicker: () => setTagPickerOpen(true),
    closeTagPicker: () => setTagPickerOpen(false),
    applyTags: (tags: string[]) => {
      setDraft((current) => ({ ...current, tags: normalizeGlucoseTags(tags) }));
      setTagPickerOpen(false);
    },
    toggleNotes: () => setNotesOpen((current) => !current),
    openCalendar: () => setPicker("date"),
    openClock: () => setPicker("time"),
    closePicker: () => setPicker(null)
  };
}

export type GlucoseFormFields = ReturnType<typeof useGlucoseFormFields>;
