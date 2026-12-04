import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { appConfig } from "../../../constants/appConfig";
import { createDemoMeals, demoFoods } from "../../../fixtures/meals";
import { createMockMealService } from "../services/mockMealService";
import { MealTestProvider, settleMeals, resetMockMeals } from "../__fixtures__/render";
import { useMealFlow, type MealFlow } from "./useMealFlow";
import type { MealBackend } from "./useMeals";
import { pickMealPhoto } from "../__fixtures__/mealPhotos";

jest.mock("../services/mealPhotos", () => jest.requireActual("../__fixtures__/mealPhotos"));

jest.mock("../../../constants/appConfig", () => ({ appConfig: { useMocks: true } }));
jest.mock("expo-router", () => ({ router: { replace: jest.fn() } }));
let model: MealFlow, renderer: ReactTestRenderer;
let backend: MealBackend | undefined;
function Form() { const current = useMealFlow("hook-account", jest.fn(), backend); useEffect(() => { model = current; }); return null; }
async function mount() { await act(async () => { renderer = create(<MealTestProvider><Form /></MealTestProvider>); }); await settleMeals(); }
function addRice() { act(() => model.changeMetadata("name", "Lunch")); act(() => model.openFood(demoFoods[0])); act(() => model.addPortion()); }
beforeEach(() => { resetMockMeals(); backend = undefined; });
afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });

it("saves an uploaded photo and retains its source ID for editing and reuse previews", async () => {
  const id = "916da53d-8017-4c77-a1f6-c0d80af4dbe9";
  const service = createMockMealService("hook-account");
  const original = service.save;
  const save = jest.spyOn(service, "save").mockImplementation(async (draft, key, options) => {
    // The remote result includes attachments; the mock catalogue remains image-free.
    const meal = await original({ ...draft, imageIds: [] }, key, options);
    return { ...meal, imageIds: [...draft.imageIds] };
  });
  backend = { accountId: "hook-account", service };
  await mount(); addRice();
  act(() => model.go("photo"));
  await act(async () => { await model.choosePhoto(); });
  act(() => model.onPhotoUploaded(id));
  expect(model.session.draft.imageIds).toEqual([id]);
  act(() => model.continuePhoto());
  expect(model.uploadedPhotoId).toBe(id);
  await act(async () => { await model.save(); });
  expect(save.mock.calls[0][0].imageIds).toEqual([id]);
  expect(model.viewed?.imageIds).toEqual([id]);
  expect(model.uploadedPhotoId).toBeNull();
  const saved = model.viewed!;
  act(() => model.editSaved(saved));
  expect(model.session.draft.imageIds).toEqual([id]);
  act(() => model.reuse(saved));
  expect(model.session.draft.imageIds).toEqual([id]);
  expect(model.session.draft.imageIds).not.toBe(saved.imageIds);
});

it("opens mock mode without login or HTTP and shares canonical records after remount", async () => {
  const network = jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("No HTTP in mock mode"));
  await mount();
  expect(model.results).toHaveLength(4); expect(model.session.saved).toHaveLength(2);
  expect(model.session.saved[0].ingredients[0].sourceRecordId).toBeTruthy();
  addRice(); act(() => model.updateDraft({ mealType: "lunch", notes: "A note" })); act(() => model.setSymptoms(["bloating"]));
  await act(async () => { await model.save(); }); await settleMeals();
  expect(model.step).toBe("saved");
  expect(model.viewed).toMatchObject({ name: "Lunch", notes: "A note", symptomsAnswer: "reported", symptoms: [{ symptomCode: "bloating" }], revision: 1 });
  expect(model.session.saved).toHaveLength(3);
  act(() => renderer.unmount()); await mount();
  expect(model.session.saved).toHaveLength(3); expect(model.session.draft.name).toBe("");
  expect(model.session.draft.ingredients).toEqual([]); expect(network).not.toHaveBeenCalled();
});
it("reads preview nutrition from the service and never substitutes local macro calculations", async () => {
  const service = createMockMealService("hook-account"); backend = { accountId: "hook-account", service };
  const original = service.preview;
  jest.spyOn(service, "preview").mockImplementation(async (...args) => {
    const result = await original(...args); result.nutrition.macroSplit.items[0].grams = "987.12345678"; result.nutrition.energyDisplay.value = "42.75"; return result;
  });
  await mount(); addRice(); await settleMeals();
  expect(model.totals.carbs).toBe("987.12345678"); expect(model.totals.calories).toBe("42.75");
});
it("retains an uncertain save's idempotency key and does not duplicate the meal on retry", async () => {
  const service = createMockMealService("hook-account"); backend = { accountId: "hook-account", service };
  const save = service.save;
  const spy = jest.spyOn(service, "save").mockImplementationOnce(async (...args) => { await save(...args); throw Object.assign(new Error("Response lost"), { kind: "network" }); });
  await mount(); addRice(); await act(async () => { await model.save(); });
  expect(model.error).toBe("save"); expect(model.session.draft.name).toBe("Lunch");
  await act(async () => { await model.save(); }); await settleMeals();
  expect(spy.mock.calls[0][1]).toBe(spy.mock.calls[1][1]); expect(model.session.saved).toHaveLength(3);
});
it("uses a new idempotency key when the confirmed payload changes after a failed attempt", async () => {
  const service = createMockMealService("hook-account"); backend = { accountId: "hook-account", service };
  const spy = jest.spyOn(service, "save").mockRejectedValueOnce(Object.assign(new Error("Offline"), { kind: "network" }));
  await mount(); addRice(); await act(async () => { await model.save(); });
  act(() => model.changeMetadata("name", "Different lunch")); await act(async () => { await model.save(); });
  expect(spy.mock.calls[0][1]).not.toBe(spy.mock.calls[1][1]);
});
it("edits frozen snapshots with the saved revision and reuses meals as new occasions", async () => {
  await mount(); const saved = model.session.saved[0], initial = JSON.stringify(saved);
  act(() => model.editSaved(saved)); act(() => model.changeMetadata("name", "Uncommitted")); act(() => model.back());
  expect(model.session.saved[0].name).toBe(saved.name);
  act(() => model.editSaved(saved)); act(() => model.changeMetadata("name", "Updated lunch"));
  await act(async () => { await model.save(); }); await settleMeals();
  expect(model.viewed).toMatchObject({ id: saved.id, loggedAt: saved.loggedAt, name: "Updated lunch", revision: 2 }); expect(model.session.saved).toHaveLength(2);
  expect(model.viewed!.ingredients[0].nutrients.map(({ id: _id, ...value }) => value)).toEqual(saved.ingredients[0].nutrients.map(({ id: _id, ...value }) => value));
  act(() => model.reuse(model.viewed!));
  expect(model.activeMeal).toMatchObject({ notes: "", symptoms: [], symptomsAnswer: "unanswered" });
  await act(async () => { await model.save(); }); await settleMeals();
  expect(model.viewed!.id).not.toBe(saved.id); expect(model.session.saved).toHaveLength(3); expect(JSON.stringify(saved)).toBe(initial);
});
it("shows revision conflicts explicitly and reloads only at the user's request", async () => {
  const service = createMockMealService("hook-account"); backend = { accountId: "hook-account", service };
  await mount(); const saved = model.session.saved[0]; act(() => model.editSaved(saved));
  await service.updateMeal(saved.id, { notes: "Changed elsewhere" }, saved.revision);
  act(() => model.changeMetadata("name", "My unsaved edit")); await act(async () => { await model.save(); });
  expect(model.error).toBe("conflict"); expect(model.activeMeal.name).toBe("My unsaved edit");
  await act(async () => { await model.reloadEditor(); });
  expect(model.activeMeal.notes).toBe("Changed elsewhere"); expect(model.session.editor?.original.revision).toBe(2);
});
it("stores nutrition preferences through the service and preserves them after remount", async () => {
  await mount(); expect(model.session.showCalories).toBe(false);
  await act(async () => { await model.toggleCalories(); }); await settleMeals();
  expect(model.session.showCalories).toBe(true);
  act(() => renderer.unmount()); await mount(); expect(model.session.showCalories).toBe(true);
});
it("creates private custom foods with explicit missing nutrients", async () => {
  await mount(); act(() => model.setCustomName("  My soup  "));
  await act(async () => { await model.addCustom(); });
  expect(model.food).toMatchObject({ name: "My soup", source: { providerSlug: "user-entered" } });
  expect(model.food!.nutrients.every(row => row.valuePer100 === null)).toBe(true);
  act(() => model.changeMetadata("name", "Soup lunch")); act(() => model.addPortion());
  await act(async () => { await model.save(); });
  expect(model.viewed!.nutrition.macroSplit.items.every(row => row.grams === null)).toBe(true);
});
it("does not use demo foods or enable writes when live mode has no authenticated backend", async () => {
  jest.replaceProperty(appConfig, "useMocks", false); await mount();
  expect(model.results).toEqual([]); expect(model.session.saved).toEqual([]); expect(model.canSave).toBe(false);
  act(() => model.changeMetadata("name", "Meal")); act(() => model.beginLogging("photo")); expect(model.step).toBe("photo");
  await act(async () => { await model.takePhoto(); });
  act(() => model.preparePhotoReview()); expect(model.step).toBe("photo");
  act(() => model.continuePhoto()); expect(model.step).toBe("search");
  expect(model.session.draft.ingredients).toHaveLength(0);
  await act(async () => { await model.save(); }); expect(model.viewed).toBeNull();
});
it("clears mock records to fixture copies on a new JavaScript session", async () => {
  await mount(); addRice(); await act(async () => { await model.save(); }); await settleMeals(); expect(model.session.saved).toHaveLength(3);
  act(() => renderer.unmount()); resetMockMeals(); await mount(); expect(model.session.saved).toHaveLength(createDemoMeals().length);
});

it("keeps photo simulation in mock mode and requires review before adding its foods", async () => {
  const network = jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Offline demo"));
  await mount(); act(() => model.changeMetadata("name", "Photo demo")); act(() => model.beginLogging("photo")); await act(async () => { await model.choosePhoto(); }); act(() => model.preparePhotoReview());
  await act(async () => { await model.analyse(true); }); expect(model.error).toBe("analysis");
  await act(async () => { await model.analyse(); }); expect(model.step).toBe("analysis"); expect(model.analysing).toBe(false);
  expect(model.session.draft.ingredients).toHaveLength(0); expect(model.suggestions).toHaveLength(3);
  act(() => model.acceptPhoto()); await settleMeals(); expect(model.activeMeal.ingredients).toHaveLength(3);
  await act(async () => { await model.save(); }); expect(model.viewed!.ingredients).toHaveLength(3);
  expect(network).not.toHaveBeenCalled();
});
it("does not navigate to a hydrated ingredient after the user has left its editor", async () => {
  const service = createMockMealService("hook-account"); backend = { accountId: "hook-account", service };
  let finish!: (food: typeof demoFoods[number]) => void;
  jest.spyOn(service, "getFood").mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  await mount(); act(() => model.editSaved(model.session.saved[0]));
  let pending!: Promise<void>; act(() => { pending = model.openIngredient(model.session.draft.ingredients[0]); });
  act(() => model.back()); await act(async () => { finish(demoFoods[0]); await pending; });
  expect(model.step).toBe("log");
});

it("restores the earlier unfinished draft after saving an edit to a different meal", async () => {
  await mount(); act(() => model.changeMetadata("name", "My unfinished meal"));
  act(() => model.editSaved(model.session.saved[0])); act(() => model.changeMetadata("name", "Edited saved meal"));
  await act(async () => { await model.save(); });
  expect(model.viewed!.name).toBe("Edited saved meal");
  expect(model.session.draft.name).toBe("My unfinished meal"); expect(model.metadata.name).toBe("My unfinished meal");
});

it("keeps exact decimal amounts when units change, including repeating serving fractions", async () => {
  await mount(); act(() => model.changeMetadata("name", "Precise portion")); act(() => model.openFood(demoFoods[0]));
  act(() => model.changeUnit("g")); act(() => model.setAmount("100.12345678"));
  act(() => model.changeUnit("serving")); expect(model.grams).toBe(100.12345678); expect(model.portionValid).toBe(true);
  act(() => model.changeUnit("g")); expect(model.grams).toBe(100.12345678);
  act(() => model.addPortion());
  expect(model.session.draft.ingredients[0].portion).toMatchObject({ kind: "defined", quantity: "1", measuredOverride: { quantity: "100.12345678", unit: "g" } });
});

it.each(["edit", "reuse"] as const)("stages image replacement only after confirmation and preserves ingredients in %s", async mode => {
  await mount();
  const saved = { ...model.session.saved[0], imageIds: ["source-image"] };
  const before = JSON.stringify(saved);
  act(() => mode === "edit" ? model.editSaved(saved) : model.reuse(saved));
  const ingredients = JSON.stringify(model.session.draft.ingredients);
  act(() => model.changeImage("source-image"));
  expect(model.step).toBe("photo");
  expect(model.editingImage).toBe(true);
  jest.mocked(pickMealPhoto).mockResolvedValueOnce({ status: "cancelled" });
  await act(async () => { await model.choosePhoto(); });
  expect(model.session.draft.imageIds).toEqual(["source-image"]);
  act(() => model.back());
  expect(model.step).toBe("editor");
  expect(model.session.draft.imageIds).toEqual(["source-image"]);
  act(() => model.changeImage("source-image"));
  await act(async () => { await model.choosePhoto(); });
  act(() => model.onPhotoUploaded("new-image"));
  expect(model.session.draft.imageIds).toEqual(["source-image"]);
  act(() => model.continuePhoto());
  expect(model.step).toBe("editor");
  expect(model.session.draft.imageIds).toEqual(["new-image"]);
  expect(JSON.stringify(model.session.draft.ingredients)).toBe(ingredients);
  expect(model.analysing).toBe(false);
  expect(model.suggestions).toEqual([]);
  expect(JSON.stringify(saved)).toBe(before);
  act(() => model.removeImage("new-image"));
  expect(model.session.draft.imageIds).toEqual([]);
  expect(JSON.stringify(model.session.draft.ingredients)).toBe(ingredients);
  expect(model.canSave).toBe(true);
  act(() => model.back());
  expect(JSON.stringify(saved)).toBe(before);
  expect(model.session.editor).toBeUndefined();
});

it("keeps the original attachment when an uploaded replacement is cancelled", async () => {
  await mount();
  const saved = { ...model.session.saved[0], imageIds: ["source-image"] };
  act(() => model.editSaved(saved));
  act(() => model.changeImage("source-image"));
  await act(async () => { await model.choosePhoto(); });
  act(() => model.onPhotoUploaded("unused-upload"));
  act(() => model.back());
  expect(model.session.draft.imageIds).toEqual(["source-image"]);
  expect(model.uploadedPhotoId).toBeNull();
  expect(model.photo).toBeNull();
  expect(saved.imageIds).toEqual(["source-image"]);
});

it("uses copy rather than create/update, retains retry keys, and allocates new keys for distinct drafts", async () => {
  const service = createMockMealService("hook-account");
  backend = { accountId: "hook-account", service };
  const copy = jest.spyOn(service, "copyMeal").mockRejectedValueOnce(Object.assign(new Error("Offline"), { kind: "network" }));
  const create = jest.spyOn(service, "save"), update = jest.spyOn(service, "updateMeal");
  await mount();
  const saved = model.session.saved[0];
  act(() => model.reuse(saved));
  await act(async () => { await model.save(); });
  expect(model.error).toBe("save");
  await act(async () => { await model.save(); });
  expect(copy.mock.calls[0][3]).toBe(copy.mock.calls[1][3]);
  expect(copy.mock.calls[0][0]).toBe(saved.id);
  expect(copy.mock.calls[0][2]).toBe(saved.revision);
  expect(copy.mock.calls[0][1].ingredients).toEqual(saved.ingredients.map(row => ({ entryId: row.entryId, reuseSnapshot: true })));
  const firstCopy = model.viewed!;
  expect(firstCopy.id).not.toBe(saved.id);
  act(() => model.reuse(saved));
  await act(async () => { await model.save(); });
  expect(copy.mock.calls[2][3]).not.toBe(copy.mock.calls[1][3]);
  expect(model.viewed!.id).not.toBe(firstCopy.id);
  expect(create).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
});

it("keeps copy mode through a source revision conflict and explicit reload", async () => {
  const service = createMockMealService("hook-account");
  backend = { accountId: "hook-account", service };
  const copy = jest.spyOn(service, "copyMeal");
  await mount();
  const saved = model.session.saved[0];
  act(() => model.reuse(saved));
  await service.updateMeal(saved.id, { notes: "Changed elsewhere" }, saved.revision);
  await act(async () => { await model.save(); });
  expect(model.error).toBe("conflict");
  expect(model.session.editor?.mode).toBe("reuse");
  await act(async () => { await model.reloadEditor(); });
  expect(model.session.editor?.mode).toBe("reuse");
  expect(model.session.editor?.original.revision).toBe(2);
  await act(async () => { await model.save(); });
  expect(copy.mock.calls[1][2]).toBe(2);
  expect(copy.mock.calls[1][3]).not.toBe(copy.mock.calls[0][3]);
  expect(model.viewed!.id).not.toBe(saved.id);
});
