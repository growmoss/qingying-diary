import type { Food, FoodCategory } from "./types";
export type FoodMeasure = "grams" | "servings";
export function normalizeFoodSearch(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\s·•®™()（）【】\-_'’]/g, "");
}
export function findFoods(
  foods: readonly Food[],
  query: string,
  category: FoodCategory | "all" = "all",
  region = "all",
  brand = "all",
): Food[] {
  const parts = query
    .trim()
    .split(/\s+/)
    .map(normalizeFoodSearch)
    .filter(Boolean);
  return foods
    .filter(
      (f) =>
        (category === "all" || f.category === category) &&
        (region === "all" || f.region === region) &&
        (brand === "all" || f.brand === brand),
    )
    .map((food, index) => {
      const name = normalizeFoodSearch(food.name);
      const haystack = normalizeFoodSearch(
        [
          food.name,
          food.brand ?? "",
          food.region,
          food.category,
          ...food.aliases,
        ].join(" "),
      );
      return {
        food,
        index,
        match: parts.every((p) => haystack.includes(p)),
        score:
          parts.reduce(
            (sum, p) =>
              sum +
              (name === p
                ? 100
                : name.startsWith(p)
                  ? 30
                  : name.includes(p)
                    ? 10
                    : 0),
            0,
          ) + (parts.length && food.region === "中国大陆" ? 2 : 0),
      };
    })
    .filter((x) => x.match)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((x) => x.food);
}
export function foodCalories(
  food: Food,
  measure: FoodMeasure,
  amount: number,
): number | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const base = measure === "grams" ? food.kcalPer100g : food.kcalPerServing;
  if (base === null || !Number.isFinite(base) || base < 0) return null;
  const calories = (base * amount) / (measure === "grams" ? 100 : 1);
  return Number.isFinite(calories) && calories <= 10000
    ? Math.round(calories)
    : null;
}
export function initialMeasure(food: Food): FoodMeasure {
  return food.brand && food.kcalPerServing !== null
    ? "servings"
    : food.kcalPer100g !== null
      ? "grams"
      : "servings";
}
export function foodDisplayCalories(food: Food): {
  calories: number;
  unit: string;
} {
  if (food.brand && food.kcalPerServing !== null)
    return { calories: food.kcalPerServing, unit: food.servingLabel };
  if (food.kcalPer100g !== null)
    return { calories: food.kcalPer100g, unit: "100 g" };
  if (food.kcalPerServing !== null)
    return { calories: food.kcalPerServing, unit: food.servingLabel };
  throw new Error("食物缺少有效能量数据");
}
export function formatFoodCalories(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
