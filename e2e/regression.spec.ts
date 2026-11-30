import { test, expect } from "@playwright/test";
import { addDays, toLocalDate } from "../src/domain/plan";
async function seed(page: import("@playwright/test").Page) {
  await page.goto("/");
  const today = toLocalDate();
  const data = {
    version: 1,
    profile: {
      age: 30,
      sex: "female",
      heightCm: 165,
      weightKg: 65,
      targetWeightKg: 60,
      targetDate: addDays(today, 120),
      startDate: today,
      activity: "light",
      riskFlag: false,
      mealRatios: { breakfast: 30, lunch: 40, dinner: 30 },
    },
    entries: [
      {
        id: "example-breakfast",
        date: today,
        meal: "breakfast",
        name: "燕麦牛奶与鸡蛋",
        calories: 365,
        createdAt: new Date().toISOString(),
      },
    ],
    favorites: [],
    weights: [
      { date: addDays(today, -6), kg: 65.8 },
      { date: addDays(today, -4), kg: 65.4 },
      { date: addDays(today, -2), kg: 65.6 },
      { date: today, kg: 65 },
    ],
    workouts: [],
  };
  await page.locator("input[type=file]").setInputFiles({
    name: "demo.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await page.getByRole("button", { name: "确认覆盖并恢复" }).click();
  await expect(page.locator(".entry")).toHaveCount(1);
}
test("loaded app can record and navigate with network offline", async ({
  page,
  context,
}) => {
  await seed(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "记录午餐", exact: true }).click();
  await page.getByRole("button", { name: "手动填写", exact: true }).click();
  await page
    .getByRole("textbox", { name: "食物名称", exact: true })
    .fill("离线午餐");
  await page
    .getByRole("spinbutton", { name: "摄入热量", exact: true })
    .fill("560");
  await page.getByRole("button", { name: "记下这一餐", exact: true }).click();
  await expect(page.locator(".entry")).toHaveCount(2);
  await page.getByRole("button", { name: "运动", exact: true }).click();
  await expect(page.locator(".video-card").first()).toBeVisible();
  await page.getByRole("button", { name: "今日", exact: true }).click();
  await expect(page.getByText("离线午餐", { exact: true })).toBeVisible();
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByText("离线午餐", { exact: true })).toBeVisible();
});
test("editing across midnight keeps the original meal date", async ({
  page,
}) => {
  const local = new Date();
  local.setHours(23, 59, 50, 0);
  await page.clock.install({ time: local });
  await seed(page);
  const oldDay = await page.getByLabel("记录日期").inputValue();
  await page
    .getByRole("button", { name: "燕麦牛奶与鸡蛋 点击编辑", exact: true })
    .click();
  await page.clock.fastForward(70000);
  await page
    .getByRole("spinbutton", { name: "摄入热量", exact: true })
    .fill("380");
  await page.getByRole("button", { name: "保存修改", exact: true }).click();
  await expect(page.locator(".entry")).toHaveCount(0);
  await page.getByLabel("记录日期").fill(oldDay);
  await expect(page.locator(".entry")).toHaveCount(1);
  await expect(page.locator(".entry b")).toContainText("380");
});
test("capture clean mobile preview with explicitly synthetic data", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page);
  await expect(page.getByRole("status")).toHaveCount(0);
  await page.screenshot({
    path: "artifacts/screenshots/mobile-today.png",
    scale: "css",
  });
  await page.getByRole("button", { name: "运动", exact: true }).click();
  await page.evaluate(() => window.scrollTo(0, 580));
  await page.screenshot({
    path: "artifacts/screenshots/mobile-exercise.png",
    scale: "css",
  });
  await page.getByRole("button", { name: "进度", exact: true }).click();
  await page.screenshot({
    path: "artifacts/screenshots/mobile-progress.png",
    scale: "css",
  });
});
