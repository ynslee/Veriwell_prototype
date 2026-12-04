import { useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Keyboard, type ScrollViewInstance, type TextInputInstance } from "react-native";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { appConfig } from "../../../constants/appConfig";
import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { earliestLogDate, getMeasurementDateTimeInputs } from "../../../utils/date";
import { customFoodNameSchema, mealNameSchema, photoDescriptionSchema, validateMealTimestamp } from "../schemas/mealEditor";
import { analyseDemoPhoto } from "../services/mealDemo";
import { beginMealEditor, cancelMealEditor, cookingMethod, confirmedDraft, defaultDefinition, draftFromSavedMeal, filterSavedMeals, loadMealSession, mealChanges, mealCopyChanges, mealId, mealMetadataPatch, mergeReviewedPhotoIngredients, newMeal, nutritionDisplay, photoMealIngredients, portionFromFields, portionGrams, removeMealIngredient, unchangedSnapshot, upsertMealIngredient } from "../services/meals";
import { useMealPhoto } from "./useMealPhoto";
import { useMealDebounce } from "./useMealDebounce";
import { mealKeys, useFoodSearch, useMealBackend, useMealHistory, useMealPreview, useMealSymptoms, useCreateMealSymptom, useNutritionDisplayPreferences, useSaveMeal, useUpdateMeal, useCopyMeal, useDeleteMeal, useUpdateNutritionPreferences, type MealBackend } from "./useMeals";
import type { Ingredient, MealSession, MealStep, PortionUnit } from "../editorTypes";
import type { CookingMethod, Food, Meal, PortionDefinition, PortionInput } from "../types";
import { foodNameMatchesExactly, localizeFood } from "../services/foodLanguage";

export function useMealFlow(accountId: string, onExit?: () => void, suppliedBackend?: MealBackend, initialMeal?: Meal) {
  const { t, i18n } = useTranslation(["meals", "common"]);
  const fallback = useMealBackend(suppliedBackend ? undefined : accountId, undefined);
  const backend = suppliedBackend ?? fallback;
  const client = useQueryClient();
  const [step, setStep] = useState<MealStep>(initialMeal ? "summary" : "log"), [trail, setTrail] = useState<MealStep[]>([]);
  const history = useMealHistory(backend);
  const vocabulary = useMealSymptoms(backend);
  const symptomCreation = useCreateMealSymptom(backend);
  const preferences = useNutritionDisplayPreferences(backend);
  const saveMutation = useSaveMeal(backend), updateMutation = useUpdateMeal(backend), copyMutation = useCopyMeal(backend), deleteMutation = useDeleteMeal(backend), preferencesMutation = useUpdateNutritionPreferences(backend);
  const timePreferences = useTimePreferences();
  const [state, setSession] = useState(loadMealSession);
  const session = useMemo(() => ({ ...state, saved: history.data?.pages.flatMap(page => page.items) ?? [], showCalories: preferences.data?.componentCodes.includes("ENERC") ?? false }), [state, history.data, preferences.data]);
  const sessionRef = useRef(session);
  useEffect(() => { sessionRef.current = session; }, [session]);
  const mealNameRef = useRef<TextInputInstance>(null);
  const [nameAttempted, setNameAttempted] = useState(false);
  const scrollViewRef = useRef<ScrollViewInstance>(null);
  const [metadata, setMetadata] = useState(() => ({ name: session.draft.name, ...getMeasurementDateTimeInputs(session.draft.measuredAt) }));
  const [touchedDateTime, setTouchedDateTime] = useState({ date: false, time: false });
  const [savedQuery, setSavedQuery] = useState(""), [pendingDelete, setPendingDelete] = useState<Meal | null>(null);
  const [query, updateQuery] = useState(appConfig.useMocks ? "rice" : "");
  const [error, setError] = useState<"search" | "analysis" | "save" | "delete" | "custom" | "ingredient" | "conflict" | "preferences" | null>(null);
  const searchQuery = useMealDebounce(query);
  const searchCurrent = query === searchQuery;
  const search = useFoodSearch(backend, { q: searchQuery, locale: i18n.language });
  const searchNeedsQuery = query.trim().length < 2;
  const searchLoading = search.isFetching || (!searchCurrent && !searchNeedsQuery);
  const results = searchCurrent ? search.data?.pages.flatMap(page => page.items) ?? [] : [];
  const moreFoods = searchCurrent && search.hasNextPage;
  // The API and mock sort exact matches first, so later pages cannot hide the first exact match.
  const searchHasNoExactMatch = searchCurrent && search.isSuccess && !searchLoading
    && !searchNeedsQuery && !results.some(food => foodNameMatchesExactly(food, searchQuery));
  const [selectedFood, setFood] = useState<Food | null>(null), [ingredientId, setIngredientId] = useState<string | null>(null);
  const food = useMemo(() => selectedFood ? localizeFood(selectedFood, i18n.language) : null, [selectedFood, i18n.language]);
  const [editingSuggestion, setEditingSuggestion] = useState(false), [amount, setAmountText] = useState("100");
  const [unit, setUnit] = useState<PortionUnit>("g"), [method, setMethod] = useState<CookingMethod>("unknown");
  const [preparationMethod, setPreparationMethod] = useState<CookingMethod | null>(null), [preparationQuery, setPreparationQuery] = useState("");
  const settledPreparationQuery = useMealDebounce(preparationQuery);
  const preparationCurrent = preparationQuery === settledPreparationQuery;
  const preparedFoods = useFoodSearch(backend, { q: preparationMethod ? settledPreparationQuery : "", preparation: preparationMethod ?? undefined, locale: i18n.language, sources: food ? [food.source.providerSlug] : undefined });
  const [definition, setDefinition] = useState<PortionDefinition | undefined>(), [definitionQuantity, setDefinitionQuantity] = useState("1");
  const [preservedPortion, setPreservedPortion] = useState<PortionInput | null>(null);
  const [analysing, setAnalysing] = useState(false);
  const photoActions = useMealPhoto(onPhotoSelected);
  const { photo } = photoActions;
  const [uploadedPhotoId, setUploadedPhotoId] = useState<string | null>(null);
  const [attachmentTarget, setAttachmentTarget] = useState<string | null | undefined>(undefined);
  const [retakeOpen, setRetakeOpen] = useState(false);
  const [photoReplacement, setPhotoReplacement] = useState<{ origin: "photo-confirm" | "analysis"; reanalyse: boolean } | null>(null);
  const [photoDescription, setPhotoDescription] = useState("");
  const [confirmedPhotoDescription, setConfirmedPhotoDescription] = useState("");
  const [suggestions, setSuggestions] = useState<Ingredient[]>([]);
  const [advanced, setAdvanced] = useState(!!initialMeal), [giOpen, setGiOpen] = useState(false), [caloriesOpen, setCaloriesOpen] = useState(false);
  const [customName, setCustomName] = useState(""), [customOpen, setCustomOpen] = useState(false);
  const [savedWasEdit, setSavedWasEdit] = useState(false), [viewed, setViewed] = useState<Meal | null>(initialMeal ?? null);
  const editorViewed = useRef<Meal | null>(null), [saving, setSaving] = useState(false), savingRef = useRef(false);
  const preferencesSavingRef = useRef(false);
  const mounted = useRef(true), operation = useRef(0), pendingSave = useRef<{ fingerprint: string; key: string } | null>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  function commit(next: MealSession) { sessionRef.current = next; setSession(next); }
  function updateDraft(patch: Partial<MealSession["draft"]>) { const current = sessionRef.current; commit({ ...current, draft: { ...current.draft, ...patch } }); }
  useEffect(() => { scrollViewRef.current?.scrollTo({ y: 0, animated: false }); }, [step]);
  function go(next: MealStep) { photoActions.cancelPending(); operation.current++; setAnalysing(false); Keyboard.dismiss(); if (next === "summary") setAdvanced(true); setPendingDelete(null); setRetakeOpen(false); setTrail(value => [...value, step]); setStep(next); setError(null); }
  function goHome() {
    if (savingRef.current) return;
    Keyboard.dismiss();
    router.dismissTo("/today");
  }
  function back() {
    if (savingRef.current) return;
    if (retakeOpen) { setRetakeOpen(false); return; }
    photoActions.cancelPending();
    if (photoReplacement && step === "photo") setPhotoReplacement(null);
    if (attachmentTarget !== undefined && step === "photo") { photoActions.remove(); setUploadedPhotoId(null); setAttachmentTarget(undefined); }
    operation.current++;
    Keyboard.dismiss();
    if (pendingDelete) { if (!savingRef.current) setPendingDelete(null); return; }
    if (analysing) { operation.current++; setAnalysing(false); }
    setGiOpen(false); setCaloriesOpen(false); setError(null);
    if (step === "editor") { const restored = cancelMealEditor(sessionRef.current); commit(restored); setMetadata({ name: restored.draft.name, ...getMeasurementDateTimeInputs(restored.draft.measuredAt) }); setViewed(editorViewed.current); }
    if (step === "saved") { setTrail([]); setStep("history"); return; }
    if (!trail.length) { if (onExit) onExit(); else router.replace("/today"); return; }
    setStep(trail[trail.length - 1]); setTrail(trail.slice(0, -1));
  }
  useEffect(() => { const listener = BackHandler.addEventListener("hardwareBackPress", () => { if (giOpen) setGiOpen(false); else if (caloriesOpen) setCaloriesOpen(false); else if (customOpen) setCustomOpen(false); else back(); return true; }); return () => listener.remove(); });
  const originalTimestamp = session.editor?.mode === "edit" ? session.editor.original.loggedAt : undefined;
  const { timestamp, errors: dateTimeErrors } = validateMealTimestamp(metadata.date, metadata.time, new Date(), originalTimestamp);
  const nameValid = mealNameSchema.safeParse(metadata.name).success, metadataValid = nameValid && !!timestamp;
  function blurDateTime(field: "date" | "time") {
    setTouchedDateTime(current => ({ ...current, [field]: true }));
  }
  function validateDateTimeOnSubmit() {
    setTouchedDateTime({ date: true, time: true });
    return !!validateMealTimestamp(metadata.date, metadata.time, new Date(), originalTimestamp).timestamp;
  }
  function beginLogging(next: "photo" | "search") {
    const dateTimeValid = validateDateTimeOnSubmit();
    if (!nameValid) { setNameAttempted(true); scrollViewRef.current?.scrollTo({ y: 0, animated: true }); mealNameRef.current?.focus(); return; }
    if (!dateTimeValid) return;
    setNameAttempted(false); go(next);
  }
  function changeMetadata(field: "name" | "date" | "time", value: string) { const next = { ...metadata, [field]: value }; setMetadata(next); updateDraft(mealMetadataPatch(next, field, originalTimestamp)); }
  function openFood(nextFood: Food, ingredient?: Ingredient) {
    setPreparationMethod(null);
    setEditingSuggestion(step === "analysis"); setFood(nextFood); setIngredientId(ingredient?.id ?? null);
    const input = ingredient?.portion;
    const selected = input?.kind === "defined" ? nextFood.portions.find(row => row.id === input.definitionId) : defaultDefinition(nextFood);
    setPreservedPortion(input ?? null);
    setDefinition(selected); setDefinitionQuantity(input?.kind === "defined" ? input.quantity : "1");
    const measured = input?.kind === "measured" ? input : input?.measuredOverride;
    if (measured) { setUnit(measured.unit === "g" || measured.unit === "kg" ? "g" : "ml"); setAmountText(String(Number(measured.quantity) * (measured.unit === "kg" || measured.unit === "l" ? 1000 : measured.unit === "dl" ? 100 : 1))); }
    else if (selected) { setUnit("serving"); setAmountText(input?.quantity ?? "1"); }
    else { setUnit(nextFood.basisUnit); setAmountText("100"); }
    setMethod(ingredient?.method ?? cookingMethod(nextFood)); go("portion");
  }
  async function openIngredient(ingredient: Ingredient) {
    if (ingredient.food) { openFood(ingredient.food, ingredient); return; }
    if (!backend || !ingredient.original?.foodId || !ingredient.original.sourceRecordId) { setError("ingredient"); return; }
    const current = ++operation.current;
    try { const selected = await backend.service.getFood(ingredient.original.foodId, ingredient.original.sourceRecordId); if (mounted.current && current === operation.current) openFood(selected, ingredient); }
    catch { if (mounted.current && current === operation.current) setError("ingredient"); }
  }
  function setAmount(value: string) {
    setPreservedPortion(null); setAmountText(value);
    if (unit === "serving") {
      const selected = portionFromFields(value, unit, definition);
      if (selected) setDefinitionQuantity(selected.quantity);
    }
  }
  const portion = useMemo(() => preservedPortion ?? portionFromFields(amount, unit, definition, definitionQuantity), [preservedPortion, amount, unit, definition, definitionQuantity]);
  const grams = food && portion ? portionGrams(portion, food) : null;
  function changeUnit(next: PortionUnit) {
    if (!food || !portion || next === unit) return;
    const display = (value: number) => String(Number(value.toFixed(8)));
    if (next === "serving") {
      if (!definition) return;
      const current = Number(amount.replace(",", "."));
      const servingGrams = portionGrams({ kind: "defined", definitionId: definition.id, quantity: "1" }, food);
      const size = unit === "g" ? servingGrams : definition.millilitres !== null ? Number(definition.millilitres) : servingGrams !== null && food.densityGPerMl !== null ? servingGrams / Number(food.densityGPerMl) : null;
      if (size === null || size <= 0) return;
      setAmountText(display(current / size));
    } else {
      let value: number | null = next === "g" ? grams : grams !== null && food.densityGPerMl !== null ? grams / Number(food.densityGPerMl) : null;
      if (unit === "serving" && next === "ml" && definition?.millilitres !== null && definition?.millilitres !== undefined) value = Number(definition.millilitres) * Number(portion.quantity);
      if (value === null) return;
      setAmountText(display(value));
    }
    // A unit switch changes presentation; keep the exact confirmed amount until edited.
    setPreservedPortion(portion);
    setUnit(next);
  }
  function chooseDefinition(id: string) {
    const selected = food?.portions.find(row => row.id === id);
    if (selected) {
      const quantity = unit === "serving" ? amount : "1";
      setPreservedPortion(null); setDefinition(selected); setDefinitionQuantity(quantity); setUnit("serving"); setAmountText(quantity);
    }
  }
  function beginPreparation(next: CookingMethod) {
    if (!food) return false;
    if (food.source.providerSlug === "user-entered" || next === cookingMethod(food)) {
      setMethod(next);
      setPreparationMethod(null);
      return true;
    }
    setPreparationMethod(next); setPreparationQuery(food.name.split(",")[0].trim().slice(0, 200));
    return false;
  }
  function selectPreparedFood(next: Food) {
    if (!preparationMethod || cookingMethod(next) !== preparationMethod || grams === null || !portion) return false;
    // The entered amount is the consumed, prepared weight, not a raw-to-cooked yield estimate.
    const quantity = next.basisUnit === "g" ? grams : next.densityGPerMl !== null ? grams / Number(next.densityGPerMl) : null;
    if (quantity === null) return false;
    const measured: PortionInput = { kind: "measured", quantity: String(Number(quantity.toFixed(8))), unit: next.basisUnit };
    setFood(next); setMethod(cookingMethod(next)); setDefinition(defaultDefinition(next)); setDefinitionQuantity("1");
    setPreservedPortion(measured); setUnit(next.basisUnit); setAmountText(measured.quantity); setPreparationMethod(null);
    return true;
  }
  function addPortion() {
    if (!food || !portion) return;
    if (editingSuggestion) setSuggestions(items => upsertMealIngredient(items, food, portion, method, ingredientId, "photo-demo"));
    else updateDraft({ ingredients: upsertMealIngredient(sessionRef.current.draft.ingredients, food, portion, method, ingredientId) });
    back();
  }
  function removeIngredient(id: string) { updateDraft({ ingredients: removeMealIngredient(sessionRef.current.draft.ingredients, id) }); }
  function onPhotoSelected() {
    if (uploadedPhotoId && attachmentTarget === undefined) updateDraft({ imageIds: (sessionRef.current.draft.imageIds ?? []).filter(id => id !== uploadedPhotoId) });
    setUploadedPhotoId(null);
    operation.current++; setAnalysing(false); setError(null);
    if (photoReplacement) {
      if (photoReplacement.reanalyse) {
        setPhotoDescription(t("meals:photo.confirmation.exampleDescription"));
        setConfirmedPhotoDescription(""); setSuggestions([]);
        setStep("photo-confirm");
      } else setStep(photoReplacement.origin);
      setPhotoReplacement(null);
      setTrail(history => {
        if (!photoReplacement.reanalyse) return history.slice(0, -1);
        const photoIndex = history.lastIndexOf("photo");
        return photoIndex >= 0 ? history.slice(0, photoIndex + 1) : [];
      });
      return;
    }
    setPhotoDescription(""); setConfirmedPhotoDescription(""); setSuggestions([]);
  }
  function removePhoto() {
    if (uploadedPhotoId && attachmentTarget === undefined) updateDraft({ imageIds: (sessionRef.current.draft.imageIds ?? []).filter(id => id !== uploadedPhotoId) });
    setUploadedPhotoId(null);
    photoActions.remove(); operation.current++; setAnalysing(false);
    setPhotoDescription(""); setConfirmedPhotoDescription(""); setSuggestions([]);
  }
  function changeImage(id: string | null) {
    photoActions.remove(); setUploadedPhotoId(null); setAttachmentTarget(id); go("photo");
  }
  function removeImage(id: string) {
    updateDraft({ imageIds: (sessionRef.current.draft.imageIds ?? []).filter(value => value !== id) });
  }
  function continuePhoto() {
    if (attachmentTarget === undefined) { go("search"); return; }
    if (!uploadedPhotoId || photoActions.pending) return;
    const ids = sessionRef.current.draft.imageIds ?? [];
    updateDraft({ imageIds: attachmentTarget === null ? [...ids, uploadedPhotoId] : ids.map(id => id === attachmentTarget ? uploadedPhotoId : id) });
    back();
  }
  function preparePhotoReview() {
    if (!appConfig.useMocks || !photo || analysing) return;
    if (!photoDescription) setPhotoDescription(t("meals:photo.confirmation.exampleDescription"));
    go("photo-confirm");
  }
  function requestRetakePhoto() {
    if (step !== "photo-confirm" && step !== "analysis") return;
    operation.current++; setAnalysing(false); Keyboard.dismiss(); setRetakeOpen(true);
  }
  function retakePhoto(reanalyse: boolean) {
    if (step !== "photo-confirm" && step !== "analysis") return;
    // Keep the existing image and edits until replacement capture succeeds.
    setPhotoReplacement({ origin: step, reanalyse }); go("photo");
  }
  async function analyse(fail = false) {
    const description = photoDescriptionSchema.safeParse(photoDescription);
    if (!appConfig.useMocks || !photo || analysing || step !== "photo-confirm" || !description.success) return;
    const current = ++operation.current; setAnalysing(true); setError(null);
    try {
      const foods = await analyseDemoPhoto(fail);
      if (mounted.current && operation.current === current) {
        setConfirmedPhotoDescription(description.data);
        setSuggestions(photoMealIngredients(foods)); go("analysis");
      }
    } catch { if (mounted.current && operation.current === current) setError("analysis"); }
    finally { if (mounted.current && operation.current === current) setAnalysing(false); }
  }
  function acceptPhoto(next: "summary" | "search" = "summary") { updateDraft({ ingredients: mergeReviewedPhotoIngredients(sessionRef.current.draft.ingredients, suggestions) }); setViewed(null); go(next); }
  function openCustom() {
    setCustomName(query);
    setCustomOpen(true);
  }
  async function addCustom() {
    const parsed = customFoodNameSchema.safeParse(customName);
    if (!parsed.success || !backend || savingRef.current) return;
    savingRef.current = true; setSaving(true);
    const current = ++operation.current;
    try {
      const custom = await backend.service.createCustomFood({ name: parsed.data, basisUnit: "g", nutrients: ["CHOAVL", "PROT", "FAT", "ENERC"].map(componentCode => ({ componentCode, valuePer100: null, status: "missing", originalLabel: null, missingReason: "not_provided" })), portions: [], densityGPerMl: null, preparation: null });
      if (!mounted.current || current !== operation.current) return;
      setCustomOpen(false); setCustomName(""); openFood(custom.food); void client.invalidateQueries({ queryKey: mealKeys.root(accountId) });
    } catch { if (mounted.current) setError("custom"); }
    finally { savingRef.current = false; if (mounted.current) setSaving(false); }
  }
  function setSymptoms(symptoms: string[]) {
    const previous = sessionRef.current.draft.symptoms;
    if (symptoms.length === previous.length && symptoms.every((id, index) => id === previous[index])) return;
    updateDraft({ symptoms, symptomsAnswer: symptoms.length ? "reported" : "none" });
  }
  async function save() {
    if (savingRef.current || !backend) return;
    const dateTimeValid = validateDateTimeOnSubmit();
    if (!nameValid || !dateTimeValid) {
      const detailsStep = sessionRef.current.editor ? "editor" : "log";
      if (step !== detailsStep) go(detailsStep);
      return;
    }
    savingRef.current = true; setSaving(true); Keyboard.dismiss();
    try {
      const current = sessionRef.current, editing = current.editor?.mode === "edit";
      let meal: Meal;
      if (editing && current.editor) meal = await updateMutation.mutateAsync({ mealId: current.editor.original.id, revision: current.editor.original.revision, changes: mealChanges(current.draft) });
      else if (current.editor?.mode === "reuse") {
        const changes = mealCopyChanges(current.draft), original = current.editor.original;
        const fingerprint = JSON.stringify({ draftId: current.draft.id, sourceId: original.id, revision: original.revision, changes });
        if (pendingSave.current?.fingerprint !== fingerprint) pendingSave.current = { fingerprint, key: mealId() };
        meal = await copyMutation.mutateAsync({ mealId: original.id, changes, revision: original.revision, idempotencyKey: pendingSave.current.key });
      } else {
        const draft = confirmedDraft(current.draft), fingerprint = JSON.stringify({ id: current.draft.id, draft });
        if (pendingSave.current?.fingerprint !== fingerprint) pendingSave.current = { fingerprint, key: mealId() };
        meal = await saveMutation.mutateAsync({ draft, idempotencyKey: pendingSave.current.key });
      }
      if (!mounted.current) return;
      pendingSave.current = null; photoActions.remove(); setUploadedPhotoId(null);
      const next = cancelMealEditor(current), draft = current.editor ? next.draft : newMeal();
      commit({ ...next, draft }); setSavedWasEdit(editing); setViewed(meal);
      setMetadata({ name: draft.name, ...getMeasurementDateTimeInputs(draft.measuredAt) });
      if (initialMeal && editing) { setTrail([]); setAdvanced(true); setStep("summary"); setError(null); }
      else go("saved");
    } catch (cause) { if (mounted.current) setError(typeof cause === "object" && cause !== null && "status" in cause && cause.status === 412 ? "conflict" : "save"); }
    finally { savingRef.current = false; if (mounted.current) setSaving(false); }
  }
  function requestDelete(meal: Meal) { if (!backend || savingRef.current) return; setError(null); setPendingDelete(meal); }
  function cancelDelete() { if (!savingRef.current) { setPendingDelete(null); setError(null); } }
  async function confirmDelete() {
    if (!pendingDelete || savingRef.current || !backend) return;
    savingRef.current = true; setSaving(true);
    try {
      await deleteMutation.mutateAsync({ mealId: pendingDelete.id, revision: pendingDelete.revision });
      if (mounted.current) {
        const deletingViewed = viewed?.id === pendingDelete.id;
        if (deletingViewed) setViewed(null);
        setPendingDelete(null); setError(null);
        if (deletingViewed) {
          if (initialMeal && onExit) onExit();
          else { setTrail([]); setStep("history"); }
        }
      }
    }
    catch (cause) { if (mounted.current) setError(typeof cause === "object" && cause !== null && "status" in cause && cause.status === 412 ? "conflict" : "delete"); }
    finally { savingRef.current = false; if (mounted.current) setSaving(false); }
  }
  function startNew() { setNameAttempted(false); setTouchedDateTime({ date: false, time: false }); const draft = newMeal(); commit({ ...cancelMealEditor(sessionRef.current), draft }); setMetadata({ name: draft.name, ...getMeasurementDateTimeInputs(draft.measuredAt) }); setViewed(null); setAdvanced(false); removePhoto(); setSuggestions([]); setTrail([]); setStep("log"); }
  function openEditor(meal: Meal, mode: "edit" | "reuse") { setNameAttempted(false); setTouchedDateTime({ date: false, time: false }); const next = beginMealEditor(sessionRef.current, meal, mode); editorViewed.current = viewed; commit(next); setMetadata({ name: next.draft.name, ...getMeasurementDateTimeInputs(next.draft.measuredAt) }); setViewed(null); setAdvanced(false); photoActions.remove(); setUploadedPhotoId(null); setAttachmentTarget(undefined); setSuggestions([]); go("editor"); }
  async function reloadEditor() {
    const id = sessionRef.current.editor?.original.id ?? pendingDelete?.id;
    if (!backend || !id || savingRef.current) return;
    const current = ++operation.current;
    try { const meal = await backend.service.getMeal(id); if (mounted.current && current === operation.current) { if (pendingDelete) { setPendingDelete(meal); setError(null); } else openEditor(meal, sessionRef.current.editor?.mode ?? "edit"); } }
    catch { if (mounted.current) setError("save"); }
  }
  function finishIngredients() { if (sessionRef.current.editor) back(); else { setViewed(null); go("summary"); } }
  function review() { setViewed(null); go("summary"); }
  const activeMeal = viewed && step === "summary" ? draftFromSavedMeal(viewed) : session.draft;
  const original = session.editor?.original;
  const frozenNutrition = viewed && step === "summary" ? viewed.nutrition : original && original.ingredients.length === activeMeal.ingredients.length && activeMeal.ingredients.every(row => unchangedSnapshot(session.editor?.mode === "reuse" && row.original ? { ...row, id: row.original.entryId } : row)) ? original.nutrition : undefined;
  const previewInput = useMemo(() => { try { return !frozenNutrition && metadataValid && activeMeal.ingredients.length ? confirmedDraft(activeMeal) : undefined; } catch { return undefined; } }, [activeMeal, frozenNutrition, metadataValid]);
  const settledPreview = useMealDebounce(previewInput);
  const previewCurrent = JSON.stringify(settledPreview) === JSON.stringify(previewInput);
  const preview = useMealPreview(backend, settledPreview);
  const [portionEntryId] = useState(mealId);
  const portionInput = useMemo(() => {
    if (!food || !portion) return undefined;
    try { return confirmedDraft({ ...session.draft, name: session.draft.name || food.name, ingredients: [{ ...upsertMealIngredient([], food, portion, method)[0], id: portionEntryId }] }); } catch { return undefined; }
  }, [food, portion, method, session.draft, portionEntryId]);
  const settledPortion = useMealDebounce(portionInput);
  const portionCurrent = JSON.stringify(settledPortion) === JSON.stringify(portionInput);
  const portionPreview = useMealPreview(backend, settledPortion);
  const activeSnapshot = viewed && step === "summary" ? viewed : original;
  const symptomOptions = [...(vocabulary.data ?? [])];
  for (const row of activeSnapshot?.symptoms ?? []) {
    const index = symptomOptions.findIndex(symptom => symptom.code === row.symptomCode);
    if (index < 0) symptomOptions.push({ code: row.symptomCode, localizedLabels: row.labelSnapshot, vocabularyVersion: row.vocabularyVersion, retiredAt: "historical" });
    else if (viewed) symptomOptions[index] = { ...symptomOptions[index], localizedLabels: row.labelSnapshot };
  }
  const language = i18n.language.toLowerCase().split(/[-_]/)[0];
  const symptomLabels: Record<string, string> = {
    bloating: t("meals:symptoms.labels.bloating"), fatigue: t("meals:symptoms.labels.fatigue"), brain_fog: t("meals:symptoms.labels.brain_fog"),
    heartburn: t("meals:symptoms.labels.heartburn"), nausea: t("meals:symptoms.labels.nausea"), headache: t("meals:symptoms.labels.headache"),
    energy_boost: t("meals:symptoms.labels.energy_boost"), stomach_cramp: t("meals:symptoms.labels.stomach_cramp"), skin_flush: t("meals:symptoms.labels.skin_flush"),
    joint_pain: t("meals:symptoms.labels.joint_pain"), good_mood: t("meals:symptoms.labels.good_mood"), sluggish: t("meals:symptoms.labels.sluggish")
  };
  return {
    t, step, go, back, goHome, showGi: preferences.data?.showGi ?? false, showMacroSplit: preferences.data?.showMacroSplit ?? true, scrollViewRef, mealNameRef, nameError: nameAttempted && !nameValid, beginLogging, session, metadata, metadataValid, nameValid, minimumDate: earliestLogDate(), changeMetadata, blurDateTime,
    dateError: touchedDateTime.date ? dateTimeErrors.date : undefined, timeError: touchedDateTime.time ? dateTimeErrors.time : undefined,
    savedQuery, setSavedQuery, filteredSavedMeals: filterSavedMeals(session.saved, savedQuery), pendingDelete, requestDelete, cancelDelete, confirmDelete,
    historyLoading: history.isPending && !!backend, historyError: history.isFetching ? null : history.error, historyHasData: history.data !== undefined, retryHistory: history.refetch, moreHistory: history.hasNextPage, loadMoreHistory: history.fetchNextPage,
    query, setQuery: updateQuery, results, searchLoading, searchNeedsQuery, searchHasNoExactMatch, retrySearch: search.refetch, searchError: searchCurrent ? search.error : null, moreFoods, loadMoreFoods: search.fetchNextPage, partialFoods: search.data?.pages.some(page => page.partial), error,
    food, amount, setAmount, unit, changeUnit, definition, chooseDefinition, method, grams, portionValid: !!portion, openFood, openIngredient, addPortion, ingredientId, removeIngredient,
    preparationMethod, preparationQuery, setPreparationQuery, beginPreparation, cancelPreparation: () => setPreparationMethod(null), selectPreparedFood,
    preparedFoods: preparationCurrent ? preparedFoods.data?.pages.flatMap(page => page.items) ?? [] : [],
    preparationLoading: preparedFoods.isFetching || !preparationCurrent, preparationError: preparationCurrent ? preparedFoods.error : null, retryPreparation: preparedFoods.refetch,
    morePreparedFoods: preparationCurrent && preparedFoods.hasNextPage, loadMorePreparedFoods: preparedFoods.fetchNextPage, partialPreparedFoods: preparedFoods.data?.pages.some(page => page.partial),
    photo, uploadedPhotoId, onPhotoUploaded: (id: string) => {
      setUploadedPhotoId(id);
      if (attachmentTarget === undefined) updateDraft({ imageIds: [...new Set([...(sessionRef.current.draft.imageIds ?? []), id])] });
    }, takePhoto: () => photoActions.choose("camera"), choosePhoto: () => photoActions.choose("gallery"), removePhoto, photoPending: photoActions.pending, photoIssue: photoActions.issue, reportPhotoError: photoActions.reportPreviewError, openCameraSettings: photoActions.settings, continuePhoto, changeImage, removeImage, editingImage: attachmentTarget !== undefined, photoDescription, setPhotoDescription, confirmedPhotoDescription, photoDescriptionValid: photoDescriptionSchema.safeParse(photoDescription).success, preparePhotoReview, requestRetakePhoto, retakePhoto, retakeOpen, closeRetake: () => setRetakeOpen(false), replacingPhotoOnly: !!photoReplacement && !photoReplacement.reanalyse, replacingPhoto: !!photoReplacement, analysing, analyse, suggestions, setSuggestions, acceptPhoto,
    advanced, setAdvanced, giOpen, setGiOpen, caloriesOpen, setCaloriesOpen,
    preferencesSaving: preferencesMutation.isPending,
    toggleCalories: async (enabled = !session.showCalories) => {
      if (savingRef.current || preferencesSavingRef.current || !preferences.data) return;
      preferencesSavingRef.current = true;
      setError(previous => previous === "preferences" ? null : previous);
      const { revision, updatedAt: _updatedAt, ...choices } = preferences.data;
      const componentCodes = choices.componentCodes.filter(code => code !== "ENERC");
      if (enabled) componentCodes.push("ENERC");
      try { await preferencesMutation.mutateAsync({ revision, choices: { ...choices, componentCodes } }); }
      catch { if (mounted.current) setError("preferences"); }
      finally { preferencesSavingRef.current = false; }
    },
    customName, setCustomName, customOpen, openCustom, closeCustom: () => setCustomOpen(false), addCustom, customValid: !!backend && customFoodNameSchema.safeParse(customName).success,
    updateDraft, setSymptoms, createSymptom: symptomCreation.mutateAsync, creatingSymptom: symptomCreation.isPending,
    symptomOptions: symptomOptions.map(row => ({ id: row.code, label: row.localizedLabels[language] ?? symptomLabels[row.code] ?? row.localizedLabels.en ?? row.code, retired: row.retiredAt !== null })),
    vocabularyError: vocabulary.error, vocabularyLoading: vocabulary.isLoading, retryVocabulary: vocabulary.refetch,
    save, savedWasEdit, isMockMode: appConfig.useMocks, connected: !!backend, canManageMeals: !!backend && !saving, canSave: !!backend && !saving && metadataValid && activeMeal.ingredients.length > 0, saving, startNew, reuse: (meal: Meal) => openEditor(meal, "reuse"), editSaved: (meal: Meal) => openEditor(meal, "edit"), viewed, activeMeal, finishIngredients,
    viewSaved: (meal: Meal) => { setViewed(meal); go("summary"); }, review, reloadEditor,
    reviewEditor: () => { if (validateDateTimeOnSubmit()) review(); },
    totals: nutritionDisplay(frozenNutrition ?? (previewCurrent ? preview.data?.nutrition : undefined)), previewLoading: !!previewInput && (!previewCurrent || preview.isPending) && !!backend, previewError: previewCurrent ? preview.error : null, retryPreview: preview.refetch,
    portionTotals: nutritionDisplay(portionCurrent ? portionPreview.data?.nutrition : undefined), portionLoading: !!portionInput && (!portionCurrent || portionPreview.isPending) && !!backend, portionError: portionCurrent ? portionPreview.error : null,
    formatDateTime: timePreferences.formatDateTime
  };
}
export type MealFlow = ReturnType<typeof useMealFlow>;
