import { useEffect, useRef, useState } from "react";
import { BackHandler, Keyboard, type ScrollViewInstance, type TextInputInstance } from "react-native";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTimePreferences } from "../../../hooks/useTimePreferences";
import { getMeasurementDateTimeInputs } from "../../../utils/date";
import { customFoodNameSchema, mealNameSchema, photoDescriptionSchema, validMealTimestamp } from "../schema/meal";
import { amountInGrams, analysePhoto, convertPortion, beginMealEditor, cancelMealEditor, hasDemoGi, loadMealSession, newMeal, nutrients, searchFoods, saveMeal, canSaveMeals, setMealCaloriePreference, mealMetadataPatch, upsertMealIngredient, removeMealIngredient, photoMealIngredients, mergeReviewedPhotoIngredients, createCustomMealFood, toggleMealSymptom, filterSavedMeals, deleteSavedMeal } from "../services/meals";
import type { Food, Ingredient, MealSession, MealStep, PortionUnit, SavedMeal } from "../types";

export function useMealFlow(accountId: string, onExit?: () => void) {
  const { t } = useTranslation(["today", "common"]);
  const timePreferences = useTimePreferences();
  const [session, setSession] = useState(() => loadMealSession(accountId));
  const mealNameRef = useRef<TextInputInstance>(null);
  const [nameAttempted, setNameAttempted] = useState(false);
  const scrollViewRef = useRef<ScrollViewInstance>(null);
  const sessionRef = useRef(session);
  const [step, setStep] = useState<MealStep>(() => session.editor ? "editor" : "log");
  const [trail, setTrail] = useState<MealStep[]>([]);
  const [metadata, setMetadata] = useState(() => ({ name: session.draft.name, ...getMeasurementDateTimeInputs(session.draft.measuredAt) }));
  const [savedQuery, setSavedQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState<SavedMeal | null>(null);
  const [query, updateQuery] = useState("");
  const [results, setResults] = useState<Food[]>([]);
  const [searchLoading, setSearchLoading] = useState(true);
  const [error, setError] = useState<"search" | "analysis" | "save" | "delete" | null>(null);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const [food, setFood] = useState<Food | null>(null);
  const [ingredientId, setIngredientId] = useState<string | null>(null);
  const [editingSuggestion, setEditingSuggestion] = useState(false);
  const [amount, setAmount] = useState("100");
  const [unit, setUnit] = useState<PortionUnit>("g");
  const [method, setMethod] = useState("raw");
  const [photo, updatePhoto] = useState<"camera" | "gallery" | null>(null);
  const [photoDescription, setPhotoDescription] = useState("");
  const [confirmedPhotoDescription, setConfirmedPhotoDescription] = useState("");
  const [analysing, setAnalysing] = useState(false);
  const [suggestions, setSuggestions] = useState<Ingredient[]>([]);
  const [advanced, setAdvanced] = useState(false);
  const [giOpen, setGiOpen] = useState(false);
  const [caloriesOpen, setCaloriesOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customOpen, setCustomOpen] = useState(false);
  const [savedWasEdit, setSavedWasEdit] = useState(false);
  const editorViewed = useRef<SavedMeal | null>(null);
  const [viewed, setViewed] = useState<SavedMeal | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const mounted = useRef(true);
  const operation = useRef(0);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  function commit(next: MealSession) {
    sessionRef.current = next;
    setSession(next);
  }
  function updateDraft(patch: Partial<MealSession["draft"]>) {
    const current = sessionRef.current;
    commit({ ...current, draft: { ...current.draft, ...patch } });
  }
  useEffect(() => { scrollViewRef.current?.scrollTo({ y: 0, animated: false }); }, [step]);
  function go(next: MealStep) {
    Keyboard.dismiss();
    if (next === "summary") setAdvanced(true);
    setPendingDelete(null);
    setTrail(history => [...history, step]); setStep(next); setError(null);
  }
  function back() {
    Keyboard.dismiss();
    if (pendingDelete) { if (!savingRef.current) setPendingDelete(null); return; }
    if (analysing) { operation.current++; setAnalysing(false); }
    setGiOpen(false); setCaloriesOpen(false); setError(null);
    if (step === "editor") {
      const restored = cancelMealEditor(sessionRef.current);
      commit(restored);
      setMetadata({ name: restored.draft.name, ...getMeasurementDateTimeInputs(restored.draft.measuredAt) });
      setViewed(editorViewed.current);
    }
    if (step === "saved") { setTrail([]); setStep("history"); return; }
    if (!trail.length) { if (onExit) onExit(); else router.replace("/today"); return; }
    setStep(trail[trail.length - 1]); setTrail(trail.slice(0, -1));
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (giOpen) { setGiOpen(false); return true; }
      if (caloriesOpen) { setCaloriesOpen(false); return true; }
      if (customOpen) { setCustomOpen(false); return true; }
      back(); return true;
    });
    return () => listener.remove();
  });
  useEffect(() => {
    let active = true;
    void searchFoods(query).then(items => { if (active) { setResults(items); setError(null); } })
      .catch(() => { if (active) setError("search"); })
      .finally(() => { if (active) setSearchLoading(false); });
    return () => { active = false; };
  }, [query, searchAttempt]);
  const timestamp = validMealTimestamp(metadata.date, metadata.time);
  const nameValid = mealNameSchema.safeParse(metadata.name).success;
  const metadataValid = nameValid && !!timestamp;
  function beginLogging(next: "photo" | "search") {
    if (!nameValid) {
      setNameAttempted(true);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      mealNameRef.current?.focus();
      return;
    }
    setNameAttempted(false);
    go(next);
  }
  function changeMetadata(field: "name" | "date" | "time", value: string) {
    const next = { ...metadata, [field]: value }; setMetadata(next);
    updateDraft(mealMetadataPatch(next, field));
  }
  function openFood(nextFood: Food, ingredient?: Ingredient) {
    setEditingSuggestion(step === "analysis");
    setFood(nextFood); setIngredientId(ingredient?.id ?? null); setAmount(String(ingredient?.grams ?? nextFood.servingGrams ?? 100));
    setUnit("g"); setMethod(ingredient?.method ?? nextFood.method); go("portion");
  }
  const grams = food ? amountInGrams(amount, unit, food) : null;
  function changeUnit(next: PortionUnit) {
    if (!food) return;
    const converted = convertPortion(amount, unit, next, food);
    if (converted !== null) { setAmount(converted); setUnit(next); }
  }
  function addPortion() {
    if (!food || grams === null) return;
    if (editingSuggestion) setSuggestions(items => upsertMealIngredient(items, food, grams, method, ingredientId, "photo-demo"));
    else updateDraft({ ingredients: upsertMealIngredient(sessionRef.current.draft.ingredients, food, grams, method, ingredientId) });
    back();
  }
  function removeIngredient(id: string) { updateDraft({ ingredients: removeMealIngredient(sessionRef.current.draft.ingredients, id) }); }
  function setPhoto(next: "camera" | "gallery" | null) {
    operation.current++;
    setAnalysing(false); updatePhoto(next); setError(null);
    setPhotoDescription(""); setConfirmedPhotoDescription(""); setSuggestions([]);
  }
  function preparePhotoReview() {
    if (!photo || analysing) return;
    if (!photoDescription) setPhotoDescription(t("today:meal.demoPhotoDescription"));
    go("photo-confirm");
  }
  function retakePhoto() {
    operation.current++;
    setAnalysing(false); setError(null);
    // Return to the existing photo step instead of stacking a second photo flow.
    setTrail(history => {
      const photoIndex = history.lastIndexOf("photo");
      return photoIndex >= 0 ? history.slice(0, photoIndex) : history;
    });
    setStep("photo");
  }
  async function analyse(fail = false) {
    const description = photoDescriptionSchema.safeParse(photoDescription);
    if (!photo || analysing || step !== "photo-confirm" || !description.success) return;
    const revision = ++operation.current; setAnalysing(true); setError(null);
    try {
      const foods = await analysePhoto(fail);
      if (!mounted.current || operation.current !== revision) return;
      setConfirmedPhotoDescription(description.data);
      setSuggestions(photoMealIngredients(foods));
      go("analysis");
    } catch { if (mounted.current && operation.current === revision) setError("analysis"); }
    finally { if (mounted.current && operation.current === revision) setAnalysing(false); }
  }
  function acceptPhoto(next: "summary" | "search" = "summary") {
    updateDraft({ ingredients: mergeReviewedPhotoIngredients(sessionRef.current.draft.ingredients, suggestions) });
    setViewed(null); go(next);
  }
  function addCustom() {
    const food = createCustomMealFood(customName);
    if (!food) return;
    setCustomOpen(false); setCustomName("");
    openFood(food);
  }
  function toggleSymptom(id: string) {
    updateDraft({ symptoms: toggleMealSymptom(sessionRef.current.draft.symptoms, id) });
  }
  async function save() {
    if (savingRef.current) return;
    if (!metadataValid) { go(sessionRef.current.editor ? "editor" : "log"); return; }
    savingRef.current = true; setSaving(true); Keyboard.dismiss();
    try {
      const editing = sessionRef.current.editor?.mode === "edit";
      const result = await saveMeal(accountId, sessionRef.current);
      if (!mounted.current) return;
      commit(result.session); setSavedWasEdit(editing); setViewed(result.meal);
      setMetadata({ name: result.session.draft.name, ...getMeasurementDateTimeInputs(result.session.draft.measuredAt) });
      go("saved");
    } catch { if (mounted.current) setError("save"); }
    finally { savingRef.current = false; if (mounted.current) setSaving(false); }
  }
  function requestDelete(meal: SavedMeal) {
    if (!canSaveMeals() || savingRef.current) return;
    setError(null); setPendingDelete(meal);
  }
  function cancelDelete() {
    if (savingRef.current) return;
    setPendingDelete(null); setError(null);
  }
  async function confirmDelete() {
    if (!pendingDelete || savingRef.current || !canSaveMeals()) return;
    savingRef.current = true; setSaving(true);
    try {
      const records = await deleteSavedMeal(accountId, pendingDelete.id);
      if (!mounted.current) return;
      commit({ ...sessionRef.current, ...records });
      if (viewed?.id === pendingDelete.id) setViewed(null);
      setPendingDelete(null); setError(null);
    } catch { if (mounted.current) setError("delete"); }
    finally { savingRef.current = false; if (mounted.current) setSaving(false); }
  }
  function startNew() {
    setNameAttempted(false);
    const draft = newMeal(); commit({ ...cancelMealEditor(sessionRef.current), draft }); setMetadata({ name: draft.name, ...getMeasurementDateTimeInputs(draft.measuredAt) });
    setViewed(null); setAdvanced(false); setPhoto(null); setSuggestions([]); setTrail([]); setStep("log");
  }
  function openEditor(meal: SavedMeal, mode: "edit" | "reuse") {
    setNameAttempted(false);
    const next = beginMealEditor(sessionRef.current, meal, mode);
    editorViewed.current = viewed;
    commit(next);
    setMetadata({ name: next.draft.name, ...getMeasurementDateTimeInputs(next.draft.measuredAt) });
    setViewed(null); setAdvanced(false); setPhoto(null); setSuggestions([]);
    go("editor");
  }
  function finishIngredients() {
    if (sessionRef.current.editor) back();
    else { setViewed(null); go("summary"); }
  }
  const activeMeal = viewed && step === "summary" ? viewed : session.draft;
  return {
    t, step, go, back, scrollViewRef, mealNameRef, nameError: nameAttempted && !nameValid, beginLogging, session, metadata, metadataValid, nameValid, timestamp, changeMetadata,
    savedQuery, setSavedQuery, filteredSavedMeals: filterSavedMeals(session.saved, savedQuery), pendingDelete, requestDelete, cancelDelete, confirmDelete,
    query, setQuery: (value: string) => { setSearchLoading(true); updateQuery(value); }, results, searchLoading, retrySearch: () => { setSearchLoading(true); setSearchAttempt(x => x + 1); }, error,
    food, amount, setAmount, unit, changeUnit, method, setMethod, grams, openFood, addPortion, ingredientId, removeIngredient,
    photo, setPhoto, photoDescription, setPhotoDescription, confirmedPhotoDescription, photoDescriptionValid: photoDescriptionSchema.safeParse(photoDescription).success, preparePhotoReview, retakePhoto, analysing, analyse, suggestions, setSuggestions, acceptPhoto,
    advanced, setAdvanced, giOpen, setGiOpen, caloriesOpen, setCaloriesOpen,
    toggleCalories: async () => {
      if (savingRef.current) return;
      const showCalories = !sessionRef.current.showCalories;
      savingRef.current = true; setSaving(true);
      try {
        await setMealCaloriePreference(accountId, showCalories);
        if (mounted.current) commit({ ...sessionRef.current, showCalories });
      } catch { if (mounted.current) setError("save"); }
      finally { savingRef.current = false; if (mounted.current) setSaving(false); }
    },
    customName, setCustomName, customOpen, setCustomOpen, addCustom, customValid: customFoodNameSchema.safeParse(customName).success,
    updateDraft, toggleSymptom, save, savedWasEdit, isMockMode: canSaveMeals(), canSave: canSaveMeals() && !saving, saving, startNew, reuse: (meal: SavedMeal) => openEditor(meal, "reuse"), editSaved: (meal: SavedMeal) => openEditor(meal, "edit"), viewed, activeMeal, finishIngredients,
    viewSaved: (meal: SavedMeal) => { setViewed(meal); go("summary"); },
    review: () => { setViewed(null); go("summary"); },
    totals: nutrients(activeMeal.ingredients), demoGi: hasDemoGi(activeMeal.ingredients),
    portionTotals: food && grams ? nutrients([{ id: "preview", food, grams, method, source: "manual" }]) : null,
    formatDateTime: timePreferences.formatDateTime
  };
}
export type MealFlow = ReturnType<typeof useMealFlow>;
