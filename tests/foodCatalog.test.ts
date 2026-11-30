import test from "node:test";
import assert from "node:assert/strict";
import {
  findFoods,
  foodCalories,
  initialMeasure,
  normalizeFoodSearch,
} from "../src/domain/foodCatalog";
import type { Food } from "../src/domain/types";
const base: Food = {
  id: "rice",
  name: "白米饭（熟）",
  category: "主食",
  kcalPer100g: 130,
  servingGrams: 100,
  kcalPerServing: 130,
  servingLabel: "100克参考份",
  servingUnit: "份",
  region: "中国台湾",
  aliases: ["米饭", "稻米"],
  source: {
    name: "测试数据",
    url: "https://example.org",
    accessedAt: "2026-11-30",
    kind: "government",
  },
  note: "测试fixture，不进入生产食品数据",
};
const brand: Food = {
  ...base,
  id: "burger",
  name: "麦当劳 汉堡",
  category: "品牌餐饮",
  brand: "麦当劳",
  region: "中国大陆",
  kcalPer100g: null,
  servingGrams: null,
  kcalPerServing: 500,
  servingLabel: "1个",
  servingUnit: "个",
  aliases: ["mcdonalds", "麦当劳汉堡"],
  source: { ...base.source, kind: "brand-official" },
};
test("mass and serving quantities compute separately without inventing mass", () => {
  assert.equal(foodCalories(base, "grams", 150), 195);
  assert.equal(foodCalories(base, "servings", 0.5), 65);
  assert.equal(foodCalories(brand, "servings", 0.5), 250);
  assert.equal(foodCalories(brand, "servings", 2), 1000);
  assert.equal(foodCalories(brand, "grams", 100), null);
  assert.equal(initialMeasure(base), "grams");
  assert.equal(initialMeasure(brand), "servings");
});
test("rejects invalid and excessive quantities and preserves zero energy", () => {
  for (const n of [NaN, Infinity, 0, -1])
    assert.equal(foodCalories(base, "grams", n), null);
  assert.equal(foodCalories(brand, "servings", 30), null);
  assert.equal(foodCalories({ ...base, kcalPer100g: 0 }, "grams", 100), 0);
});
test("search spans brand/aliases/category and supports multi-keyword", () => {
  assert.deepEqual(
    findFoods([base, brand], "麦当劳 汉堡").map((f) => f.id),
    ["burger"],
  );
  assert.equal(findFoods([base, brand], "MCDONALDS").length, 1);
  assert.equal(findFoods([base, brand], "稻米").length, 1);
  assert.equal(normalizeFoodSearch("ＫＦＣ (原味)"), "kfc原味");
});
test("category/region/brand filters never leak another region", () => {
  assert.equal(findFoods([base, brand], "", "品牌餐饮").length, 1);
  assert.equal(
    findFoods([base, brand], "", "all", "中国台湾", "麦当劳").length,
    0,
  );
  assert.equal(
    findFoods([base, brand], "", "all", "中国大陆", "麦当劳").length,
    1,
  );
});
