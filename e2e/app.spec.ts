import { test, expect } from "@playwright/test";
async function onboard(page: import("@playwright/test").Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /慢慢来/ })).toBeVisible();
  await page.getByRole("button", { name: "查看我的热量计划" }).click();
  await expect(page.getByText(/每日估算预算/)).toBeVisible();
  await page.getByRole("button", { name: "开始我的轻盈日记" }).click();
  await expect(
    page.getByRole("heading", { name: "今天，也好好吃饭。" }),
  ).toBeVisible();
}
test("onboarding, searched/manual food, favorite, persistence, photo and backup restore", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await onboard(page);
  await page.getByRole("button", { name: "记录早餐", exact: true }).click();
  await page
    .getByRole("textbox", { name: "搜索食物", exact: true })
    .fill("鸡蛋");
  await page.locator(".food").first().click();
  await page.getByRole("spinbutton", { name: "食用重量" }).fill("100");
  await page.getByRole("checkbox", { name: /同时保存为常吃/ }).check();
  await page.getByRole("button", { name: "记下这一餐", exact: true }).click();
  await expect(page.locator(".entry")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".entry")).toHaveCount(1);
  await page.getByRole("button", { name: "记录午餐", exact: true }).click();
  await page.getByRole("button", { name: "常吃餐食", exact: true }).click();
  await page.locator(".food").first().click();
  await page.getByRole("button", { name: "记下这一餐", exact: true }).click();
  await expect(page.locator(".entry")).toHaveCount(2);
  await expect(page.locator(".meal-lunch .entry-name")).toContainText("100 g");
  await page.getByRole("button", { name: "记录晚餐", exact: true }).click();
  await page.getByRole("button", { name: "手动填写", exact: true }).click();
  await page
    .getByRole("textbox", { name: "食物名称", exact: true })
    .fill("自制蔬菜饭");
  await page
    .getByRole("spinbutton", { name: "摄入热量", exact: true })
    .fill("425");
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=",
    "base64",
  );
  await page
    .locator("dialog input[type=file]")
    .setInputFiles({ name: "meal.png", mimeType: "image/png", buffer: png });
  await expect(page.getByAltText("本餐留存照片")).toBeVisible();
  await page.getByRole("button", { name: "记下这一餐", exact: true }).click();
  await expect(page.locator(".entry")).toHaveCount(3);
  await expect(page.getByAltText("自制蔬菜饭照片")).toBeVisible();
  await expect(page.getByRole("status")).toHaveCount(0);
  await page.screenshot({
    path: "artifacts/screenshots/01-today.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "自制蔬菜饭 含餐食照片", exact: true })
    .click();
  await page
    .getByRole("spinbutton", { name: "摄入热量", exact: true })
    .fill("450");
  await page.getByRole("button", { name: "保存修改", exact: true }).click();
  await expect(page.locator(".meal-dinner .entry b")).toContainText("450");
  await page.getByRole("button", { name: "前一天", exact: true }).click();
  await expect(page.locator(".entry")).toHaveCount(0);
  await page.getByRole("button", { name: "回今天", exact: true }).click();
  await expect(page.locator(".entry")).toHaveCount(3);
  await page.getByRole("button", { name: "我的", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /导出本地备份/ }).click();
  const backup = await download;
  await backup.saveAs("artifacts/test-backup.json");
  await page
    .getByRole("button", { name: "清除本机全部数据", exact: true })
    .click();
  await page.getByRole("button", { name: "取消", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "我的轻盈计划." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "清除本机全部数据", exact: true })
    .click();
  await page.getByRole("button", { name: "确认清除", exact: true }).click();
  await expect(page.getByRole("heading", { name: /慢慢来/ })).toBeVisible();
  await page
    .locator("input[type=file]")
    .setInputFiles("artifacts/test-backup.json");
  await page.getByRole("button", { name: "确认覆盖并恢复" }).click();
  await expect(page.locator(".entry")).toHaveCount(3);
  await page.reload();
  await expect(page.getByAltText("自制蔬菜饭照片")).toBeVisible();
  await page
    .getByRole("button", { name: "删除自制蔬菜饭", exact: true })
    .click();
  await page.getByRole("button", { name: "确认删除", exact: true }).click();
  await expect(page.locator(".entry")).toHaveCount(2);
  expect(errors).toEqual([]);
});
test("video filtering, workout log and weight trend", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "运动", exact: true }).click();
  await expect(page.locator(".video-card").first()).toBeVisible();
  await expect(page.getByRole("status")).toHaveCount(0);
  await page.screenshot({
    path: "artifacts/screenshots/02-move.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "完成后打卡", exact: true })
    .first()
    .click();
  await page.getByRole("spinbutton").fill("12");
  await page.getByRole("button", { name: "保存打卡" }).click();
  await expect(page.getByText("已完成", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "进度", exact: true }).click();
  await expect(page.getByText("12 分钟", { exact: true })).toHaveCount(2);
  await page.getByRole("button", { name: "记体重", exact: false }).click();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const day = [
    yesterday.getFullYear(),
    String(yesterday.getMonth() + 1).padStart(2, "0"),
    String(yesterday.getDate()).padStart(2, "0"),
  ].join("-");
  await page.getByLabel("体重日期").fill(day);
  await page.getByRole("spinbutton", { name: "记录体重数值" }).fill("65.5");
  await page.getByRole("button", { name: "保存体重" }).click();
  await expect(page.getByRole("img", { name: /体重趋势/ })).toBeVisible();
  await expect(page.getByRole("status")).toHaveCount(0);
  await page.screenshot({
    path: "artifacts/screenshots/03-progress.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "我的", exact: true }).click();
  await expect(page.getByRole("status")).toHaveCount(0);
  await page.screenshot({
    path: "artifacts/screenshots/04-settings.png",
    fullPage: true,
  });
});
test("risky profile disables automatic calories and rejects malformed backup", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("spinbutton", { name: "年龄", exact: true }).fill("17");
  await page.getByRole("button", { name: "查看我的热量计划" }).click();
  await expect(page.getByText("仅记录模式", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "开始我的轻盈日记" }).click();
  await expect(page.getByText("记录饮食，不设减重预算")).toBeVisible();
  await page.getByRole("button", { name: "我的", exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":9}'),
  });
  await expect(page.getByRole("status")).toContainText(
    "备份格式或版本不受支持",
  );
  await expect(
    page.getByRole("heading", { name: "我的轻盈计划." }),
  ).toBeVisible();
});
test("narrow mobile layout does not overflow", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await onboard(page);
  for (const name of ["今日", "运动", "进度", "我的"]) {
    await page.getByRole("button", { name, exact: true }).click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
});
