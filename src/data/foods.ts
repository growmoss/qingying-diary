import type { Food, FoodCategory } from "../domain/types";
import baseFoods from "./base-foods.json" with { type: "json" };
import brandFoods from "./brand-foods.json" with { type: "json" };

export const FOOD_DATA_NOTE =
  "本库按来源保留能量计量单位、地区与样品状态。政府食物成分是样品参考值，品牌值适用于对应地区、规格及资料日期，不保证当前门店所有产品相同。烹调、用油、生熟重量和含水量会改变热量；请优先核对实际包装或门店说明。不用其他地区同名产品替代中国大陆配方，也不把毫升直接当作克。100克参考份只是录入起点，不是建议食用量。";
export const FOOD_CATEGORIES: readonly FoodCategory[] = [
  "主食",
  "肉蛋鱼",
  "奶豆类",
  "蔬菜",
  "水果",
  "常见菜肴",
  "零食饮品",
  "调味油脂",
  "品牌餐饮",
];
// The old unverified starter estimates are replaced, not relabelled as verified facts.
const curated = [
  "A0550601",
  "K01001",
  "L01021",
  "D32004",
  "I04024",
  "E5800101",
  "K01121",
  "K0150303",
];
const basic = (baseFoods as Food[])
  .map((food, index) => ({
    food,
    index,
    rank: curated.findIndex((id) => food.id.toUpperCase().endsWith(id)),
  }))
  .sort(
    (a, b) =>
      (a.rank < 0 ? 999 : a.rank) - (b.rank < 0 ? 999 : b.rank) ||
      a.index - b.index,
  )
  .map((x) => x.food);
export const FOODS: readonly Food[] = [...basic, ...(brandFoods as Food[])];
export const FOOD_BRANDS = [
  ...new Set(FOODS.map((f) => f.brand).filter((b): b is string => !!b)),
];
export const FOOD_REGIONS = [...new Set(FOODS.map((f) => f.region))];
