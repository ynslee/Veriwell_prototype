import type { Food, Ingredient, SavedMeal } from "../features/meals/types";

// Illustrative, per-100g fixture values. No external food database or AI calls.
export const demoFoods: Food[] = [
  { id: "brown-rice", name: "Brown rice, cooked", servingGrams: 150, carbs: 23, protein: 2.7, fat: 0.9, method: "boiled" },
  { id: "white-rice", name: "White rice, cooked", servingGrams: 150, carbs: 28, protein: 2.7, fat: 0.3, method: "boiled" },
  { id: "basmati", name: "Basmati rice, cooked", servingGrams: 150, carbs: 25, protein: 3, fat: 0.5, method: "boiled" },
  { id: "chicken", name: "Chicken breast", servingGrams: 100, carbs: 0, protein: 31, fat: 3.6, method: "grilled" },
  { id: "avocado", name: "Avocado", servingGrams: 50, carbs: 8.5, protein: 2, fat: 14.7, method: "raw" },
  { id: "broccoli", name: "Broccoli", servingGrams: 80, carbs: 7, protein: 2.4, fat: 0.4, method: "steamed" }
];

/** Featured examples on the manual ingredient search screen. */
export const manualFoodExamples = demoFoods.filter(food =>
  ["brown-rice", "white-rice", "basmati"].includes(food.id));

const ingredient = (food: Food, grams: number): Ingredient => ({
  id: `example-${food.id}`, food: { ...food }, grams, method: food.method, source: "manual"
});

/** Fresh objects and past timestamps keep demo records editable and isolated. */
export function createDemoMeals(now = new Date()): SavedMeal[] {
  const timestamp = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * 60 * 60 * 1000).toISOString();
  return [
    {
      id: "example-chicken-rice-bowl", name: "Rice & chicken bowl", mealType: "lunch",
      measuredAt: timestamp(2), savedAt: timestamp(2),
      ingredients: [ingredient(demoFoods[0], 150), ingredient(demoFoods[3], 100), ingredient(demoFoods[4], 50)],
      notes: "Example lunch with grilled chicken, brown rice and fresh avocado.",
      symptoms: ["good-mood"]
    },
    {
      id: "example-chicken-broccoli", name: "Chicken, basmati rice and broccoli", mealType: "dinner",
      measuredAt: timestamp(20), savedAt: timestamp(20),
      ingredients: [ingredient(demoFoods[2], 150), ingredient(demoFoods[3], 120), ingredient(demoFoods[5], 80)],
      notes: "Example dinner with steamed broccoli and grilled chicken.",
      symptoms: []
    }
  ];
}
