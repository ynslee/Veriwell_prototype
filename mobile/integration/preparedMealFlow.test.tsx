import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { demoFoods } from "../fixtures/meals";
import { useMealFlow, type MealFlow } from "../features/meals/hooks/useMealFlow";
import { createMockMealService } from "../features/meals/services/mockMealService";
import { MealTestProvider, resetMockMeals, settleMeals } from "../features/meals/__fixtures__/render";
import type { MealBackend } from "../features/meals/hooks/useMeals";

jest.mock("../constants/appConfig", () => ({ appConfig: { useMocks: true } }));
let renderer: ReactTestRenderer, model: MealFlow, backend: MealBackend;
function Form() { model = useMealFlow("prepared-test", undefined, backend); return null; }
beforeEach(() => { resetMockMeals(); backend = { accountId: "prepared-test", service: createMockMealService("prepared-test") }; });
afterEach(() => { act(() => renderer?.unmount()); jest.restoreAllMocks(); });

async function mount() {
  await act(async () => { renderer = create(<MealTestProvider><Form /></MealTestProvider>); }); await settleMeals();
  act(() => { model.changeMetadata("name", "Prepared rice lunch"); model.openFood(demoFoods[6]); });
  act(() => model.changeUnit("g"));
  act(() => model.setAmount("200")); await settleMeals();
}

it("replaces the source with a confirmed prepared food and recalculates both preview and saved meal", async () => {
  const network = jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Mock mode must stay offline"));
  await mount();
  expect(model.portionTotals.carbs).toBe("142.7");
  act(() => { model.beginPreparation("boiled"); }); await settleMeals();
  expect(model.preparedFoods.map(food => food.name)).toEqual(["Brown rice, cooked"]);
  expect(model.food?.sourceRecordId).toBe(demoFoods[6].sourceRecordId);
  act(() => { expect(model.selectPreparedFood(model.preparedFoods[0])).toBe(true); }); await settleMeals();
  expect(model.grams).toBe(200); expect(model.method).toBe("boiled");
  expect(model.portionTotals.carbs).toBe("46");
  expect(model.food?.sourceRecordId).toBe(demoFoods[0].sourceRecordId);
  act(() => { model.addPortion(); model.review(); }); await settleMeals();
  expect(model.totals.carbs).toBe("46");
  await act(async () => { await model.save(); }); await settleMeals();
  expect(model.viewed!.ingredients[0]).toMatchObject({ sourceRecordId: demoFoods[0].sourceRecordId, cookingMethod: "boiled", portion: { grams: "200", input: { kind: "measured", quantity: "200", unit: "g" } } });
  expect(model.viewed!.nutrition.macroSplit.items.find(row => row.componentCode === "CHOAVL")?.grams).toBe("46");
  expect(network).not.toHaveBeenCalled();
});

it("keeps the selected source and values when no corresponding prepared food is available", async () => {
  await mount();
  act(() => { model.beginPreparation("steamed"); }); await settleMeals();
  expect(model.preparedFoods).toEqual([]);
  expect(model.food?.sourceRecordId).toBe(demoFoods[6].sourceRecordId);
  expect(model.method).toBe("raw"); expect(model.portionTotals.carbs).toBe("142.7");
  act(() => { model.cancelPreparation(); });
  expect(model.preparationMethod).toBeNull(); expect(model.method).toBe("raw");
});
