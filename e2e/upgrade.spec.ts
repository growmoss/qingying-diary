import { test, expect } from "@playwright/test";
import { FOODS } from "../src/data/foods";
import { addDays, toLocalDate } from "../src/domain/plan";
async function setup(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "查看我的热量计划" }).click();
  await page.getByRole("button", { name: "开始我的轻盈日记" }).click();
  await expect(
    page.getByRole("heading", { name: "今天，也好好吃饭。" }),
  ).toBeVisible();
}
test("daily and weekly requested pace appears immediately and persists in settings", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("身高", { exact: true }).fill("175");
  await page.getByLabel("当前体重", { exact: true }).fill("80");
  await page.getByLabel("目标体重", { exact: true }).fill("75");
  await page
    .getByLabel("目标日期", { exact: true })
    .fill(addDays(toLocalDate(), 100));
  const pace = page.getByRole("region", { name: "目标要求的平均速度" });
  await expect(pace).toContainText("0.050");
  await expect(pace).toContainText("0.350");
  await expect(pace).toContainText("100 个本地日历天");
  await page.getByRole("button", { name: "查看我的热量计划" }).click();
  await page.getByRole("button", { name: "开始我的轻盈日记" }).click();
  await page.getByRole("button", { name: "我的", exact: true }).click();
  await expect(pace).toContainText("0.050");
  await page.reload();
  await page.getByRole("button", { name: "我的", exact: true }).click();
  await expect(pace).toContainText("0.350");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 220));
  await expect(page.getByRole("status")).toHaveCount(0);
  await page.screenshot({
    path: "artifacts/screenshots/v020-pace.png",
    scale: "css",
  });
});
test("mainland official branded item supports portions without invented grams and favorite keeps region", async ({
  page,
}) => {
  await setup(page);
  await page.getByRole("button", { name: "记录午餐", exact: true }).click();
  await page.getByLabel("搜索食物", { exact: true }).fill("麦当劳巨无霸");
  const food = FOODS.find((f) => f.id === "mcd-cn-p49-t28")!;
  expect(food).toBeTruthy();
  expect(food.kcalPer100g).toBeNull();
  await page.locator(`[data-food-id="${food.id}"]`).click();
  await expect(page.locator(".source-card")).toContainText("中国大陆");
  await expect(page.locator(".source-card")).toContainText("品牌官方资料");
  await expect(page.getByLabel("食用重量", { exact: true })).toHaveCount(0);
  await page.getByLabel("食用份数", { exact: true }).fill("2");
  await expect(page.locator(".calorie-preview")).toContainText(
    String(Math.round(food.kcalPerServing! * 2)),
  );
  await page.getByRole("checkbox", { name: /同时保存为常吃/ }).check();
  await page.getByRole("button", { name: "记下这一餐", exact: true }).click();
  await expect(page.locator(".entry")).toContainText("中国大陆");
  await expect(page.locator(".entry")).toContainText("2 × 1个");
  await page.getByRole("button", { name: "记录晚餐", exact: true }).click();
  await page.getByRole("button", { name: "常吃餐食", exact: true }).click();
  await expect(page.locator(".food")).toContainText("中国大陆");
  await page.locator(".food").first().click();
  await page.getByRole("button", { name: "记下这一餐", exact: true }).click();
  await expect(page.locator(".meal-dinner .entry")).toContainText("2 × 1个");
  await page.reload();
  await expect(page.locator(".entry")).toHaveCount(2);
});
test("full catalogue filters and pagination; changing measuring unit preserves quantity", async ({
  page,
}) => {
  await setup(page);
  await page.getByRole("button", { name: "记录早餐", exact: true }).click();
  await expect(page.locator(".catalog-summary")).toContainText(
    FOODS.length.toLocaleString(),
  );
  await expect(page.locator(".food")).toHaveCount(30);
  await page.getByRole("button", { name: /再显示 30 项/ }).click();
  await expect(page.locator(".food")).toHaveCount(60);
  await page.getByLabel("食物分类", { exact: true }).selectOption("蔬菜");
  await expect(page.locator(".food").first()).toBeVisible();
  await page.getByLabel("食物分类", { exact: true }).selectOption("all");
  await page.getByLabel("搜索食物", { exact: true }).fill("白米饭");
  const rice = FOODS.find((f) => f.id === "tfda-a0550601")!;
  await page.locator(`[data-food-id="${rice.id}"]`).click();
  await page.getByLabel("食用重量", { exact: true }).fill("200");
  const expected = String(Math.round(rice.kcalPer100g! * 2));
  await expect(page.locator(".calorie-preview")).toContainText(expected);
  await page.getByRole("button", { name: "按克数", exact: true }).click();
  await expect(page.getByLabel("食用重量", { exact: true })).toHaveValue("200");
  await page.getByRole("button", { name: "按份数", exact: true }).click();
  await expect(page.getByLabel("食用份数", { exact: true })).toHaveValue("2");
  await expect(page.locator(".calorie-preview")).toContainText(expected);
  await page.getByLabel("食用份数", { exact: true }).fill("0.5");
  await page.getByRole("button", { name: "按克数", exact: true }).click();
  await expect(page.getByLabel("食用重量", { exact: true })).toHaveValue("50");
});
test("Taiwan KFC reference is hidden by default and explicitly confirmed before use", async ({
  page,
}) => {
  await setup(page);
  await page.getByRole("button", { name: "记录午餐", exact: true }).click();
  await page.getByLabel("搜索食物", { exact: true }).fill("肯德基");
  await expect(page.locator(".food")).toHaveCount(0);
  await expect(page.getByText(/暂未核验到中国大陆肯德基/)).toBeVisible();
  await page.getByRole("checkbox", { name: /包含第三方参考/ }).check();
  await expect(page.locator(".food")).toHaveCount(26);
  await page.getByLabel("食物地区", { exact: true }).selectOption("中国大陆");
  await expect(page.locator(".food")).toHaveCount(0);
  await page.getByLabel("食物地区", { exact: true }).selectOption("中国台湾");
  const food = FOODS.find(
    (f) => f.id === "kfc-tw-secondary-kara-chicken-burger",
  )!;
  await page.locator(`[data-food-id="${food.id}"]`).click();
  await expect(page.locator(".source-card")).toContainText("第三方参考");
  await page.getByRole("button", { name: "记下这一餐", exact: true }).click();
  await expect(page.locator("dialog")).toBeVisible();
  await page.getByRole("checkbox", { name: /我已核对这是中国台湾/ }).check();
  await page.getByLabel("食用份数", { exact: true }).fill("0.5");
  await expect(page.locator(".calorie-preview")).toContainText(
    String(Math.round(food.kcalPerServing! / 2)),
  );
  await page.getByRole("button", { name: "记下这一餐", exact: true }).click();
  await expect(page.locator(".entry")).toContainText("中国台湾");
  await expect(page.locator(".entry")).toContainText("第三方参考");
});
test("food data never overwrites imported v0.1 diary calories", async ({
  page,
}) => {
  await page.goto("/");
  const data = {
    version: 1,
    profile: {
      age: 30,
      sex: "female",
      heightCm: 165,
      weightKg: 65,
      targetWeightKg: 60,
      targetDate: addDays(toLocalDate(), 120),
      activity: "light",
      riskFlag: false,
      mealRatios: { breakfast: 30, lunch: 40, dinner: 30 },
    },
    entries: [
      {
        id: "old-rice",
        date: toLocalDate(),
        meal: "lunch",
        name: "白米饭（熟）",
        calories: 174,
        grams: 150,
        createdAt: new Date().toISOString(),
      },
    ],
    favorites: [
      { id: "old-fav", name: "白米饭（熟）", calories: 174, grams: 150 },
    ],
    weights: [],
    workouts: [],
  };
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "old.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
  await page.getByRole("button", { name: "确认覆盖并恢复" }).click();
  await expect(page.locator(".entry b")).toContainText("174");
  await page.reload();
  await expect(page.locator(".entry b")).toContainText("174");
  await page.getByRole("button", { name: "记录晚餐", exact: true }).click();
  await page.getByRole("button", { name: "常吃餐食", exact: true }).click();
  await page.locator(".food").first().click();
  await expect(page.getByLabel("摄入热量", { exact: true })).toHaveValue("174");
});
