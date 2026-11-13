import { appConfig } from "../../../constants/appConfig";
import { resetMealMocks } from "../services/meals";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { useMealFlow, type MealFlow } from "./useMealFlow";
import { useMealScreenActive } from "./useMealScreenActive";
import { createDemoMeals } from "../../../fixtures/meals";

jest.mock("../../../constants/appConfig", () => ({ appConfig: { useMocks: false } }));
let mockFocusEffect: () => void | (() => void);
jest.mock("expo-router", () => ({ useFocusEffect: (callback: typeof mockFocusEffect) => { mockFocusEffect = callback; } }));

describe("fixture-backed meal flow", () => {
  let model: MealFlow;
  let renderer: ReactTestRenderer;
  function Form() { model = useMealFlow("hook-account", jest.fn()); return null; }
  beforeEach(() => { resetMealMocks(); });
  afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });

  it("discards all inputs on remount", async () => {
    await act(async () => { renderer = create(<Form />); });
    act(() => model.changeMetadata("name", "Private lunch"));
    act(() => model.updateDraft({ mealType: "lunch", notes: "Private notes" }));
    act(() => model.toggleSymptom("fatigue"));
    await act(async () => { await model.toggleCalories(); });
    act(() => model.openFood(model.results[0]));
    act(() => model.addPortion());
    expect(model.session.draft.ingredients).toHaveLength(1);
    act(() => renderer.unmount());
    await act(async () => { renderer = create(<Form />); });
    expect(model.step).toBe("log");
    expect(model.metadata.name).toBe("");
    expect(model.session.draft).toMatchObject({ ingredients: [], notes: "", symptoms: [] });
    expect(model.session.draft.mealType).toBeUndefined();
    expect(model.session.showCalories).toBe(false);
    expect(model.session.saved).toEqual([]);
  });

  it("unmounts the form on tab blur and starts fresh on focus", async () => {
    function Screen() { return useMealScreenActive() ? <Form /> : null; }
    await act(async () => { renderer = create(<Screen />); });
    let blur: void | (() => void);
    await act(async () => { blur = mockFocusEffect(); });
    act(() => model.changeMetadata("name", "Do not retain"));
    act(() => model.toggleSymptom("bloating"));
    act(() => { if (blur) blur(); });
    expect(renderer.root.findAllByType(Form)).toHaveLength(0);
    await act(async () => { mockFocusEffect(); });
    expect(model.metadata.name).toBe("");
    expect(model.session.draft.symptoms).toEqual([]);
  });

  it("uses examples as independent previews without changing them", async () => {
    await act(async () => { renderer = create(<Form />); });
    const example = createDemoMeals()[0];
    const original = JSON.parse(JSON.stringify(example));
    act(() => model.reuse(example));
    act(() => model.changeMetadata("name", "Preview only"));
    act(() => model.toggleSymptom("fatigue"));
    act(() => model.go("search"));
    act(() => model.openFood(model.session.draft.ingredients[0].food, model.session.draft.ingredients[0]));
    act(() => model.setAmount("175"));
    act(() => model.addPortion());
    act(() => model.finishIngredients());
    expect(model.step).toBe("editor");
    act(() => model.review());
    expect(model.step).toBe("summary");
    expect(model.activeMeal.ingredients[0].grams).toBe(175);
    expect(model.session.saved).toEqual([]);
    expect(example).toEqual(original);
  });

  it("stages demo photo results for preview and supports retry", async () => {
    await act(async () => { renderer = create(<Form />); });
    act(() => model.changeMetadata("name", "Photo preview"));
    act(() => model.go("photo"));
    act(() => model.setPhoto("gallery"));
    act(() => model.preparePhotoReview());
    await act(async () => { await model.analyse(true); });
    expect(model.error).toBe("analysis");
    await act(async () => { await model.analyse(); });
    expect(model.session.draft.ingredients).toEqual([]);
    await act(async () => { model.acceptPhoto(); });
    expect(model.activeMeal.ingredients).toHaveLength(3);
    expect(model.session.saved).toEqual([]);
  });
  it("saves all fields, restores mock records after remount, and edits without duplicates", async () => {
    jest.replaceProperty(appConfig, "useMocks", true);
    await act(async () => { renderer = create(<Form />); });
    const initialCount = model.session.saved.length;
    act(() => model.changeMetadata("name", "New lunch"));
    act(() => model.updateDraft({ mealType: "lunch", notes: "A note" }));
    act(() => model.toggleSymptom("bloating"));
    act(() => model.openFood(model.results[0]));
    act(() => model.addPortion());
    await act(async () => { await model.toggleCalories(); });
    await act(async () => { await model.save(); });
    expect(model.step).toBe("saved");
    const saved = model.session.saved[0];
    expect(saved).toMatchObject({ name: "New lunch", mealType: "lunch", notes: "A note", symptoms: ["bloating"] });
    act(() => renderer.unmount());
    await act(async () => { renderer = create(<Form />); });
    expect(model.session.saved).toHaveLength(initialCount + 1);
    expect(model.session.showCalories).toBe(true);
    act(() => model.go("history"));
    act(() => model.editSaved(model.session.saved[0]));
    act(() => model.changeMetadata("name", "Uncommitted edit"));
    act(() => model.back());
    expect(model.session.saved[0].name).toBe("New lunch");
    act(() => model.editSaved(model.session.saved[0]));
    act(() => model.changeMetadata("name", "Updated lunch"));
    await act(async () => { await model.save(); });
    expect(model.savedWasEdit).toBe(true);
    expect(model.session.saved).toHaveLength(initialCount + 1);
    expect(model.session.saved[0]).toMatchObject({ id: saved.id, measuredAt: saved.measuredAt, name: "Updated lunch" });
  });

  it("resets saved meals and preferences to fixture copies on a new JavaScript session", async () => {
    jest.replaceProperty(appConfig, "useMocks", true);
    const fetcher = jest.spyOn(globalThis, "fetch");
    await act(async () => { renderer = create(<Form />); });
    const initialCount = model.session.saved.length;
    act(() => model.changeMetadata("name", "Session-only meal"));
    act(() => model.openFood(model.results[0]));
    act(() => model.addPortion());
    await act(async () => { await model.save(); });
    await act(async () => { await model.toggleCalories(); });
    expect(model.session.saved).toHaveLength(initialCount + 1);
    expect(fetcher).not.toHaveBeenCalled();
    act(() => renderer.unmount());
    resetMealMocks();
    await act(async () => { renderer = create(<Form />); });
    expect(model.session.saved).toHaveLength(initialCount);
    expect(model.session.saved.some(meal => meal.name === "Session-only meal")).toBe(false);
    expect(model.session.showCalories).toBe(false);
    expect(model.metadata.name).toBe("");
  });
});
