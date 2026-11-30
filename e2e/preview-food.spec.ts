import { test, expect } from '@playwright/test';
import { addDays, toLocalDate } from '../src/domain/plan';
test('capture food catalogue preview with synthetic data', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const today = toLocalDate();
  const data = { version: 1, profile: { age: 32, sex: 'female', heightCm: 168, weightKg: 68, targetWeightKg: 60, targetDate: addDays(today, 150), startDate: today, activity: 'light', riskFlag: false, mealRatios: { breakfast: 30, lunch: 40, dinner: 30 } }, entries: [], favorites: [], weights: [{ date: addDays(today, -8), kg: 68.6 }, { date: today, kg: 68 }], workouts: [] };
  await page.locator('input[type=file]').setInputFiles({ name: 'demo.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await page.getByRole('button', { name: '确认覆盖并恢复' }).click();
  await page.getByRole('button', { name: '记录午餐', exact: true }).click();
  await page.getByLabel('搜索食物', { exact: true }).fill('麦当劳');
  await expect(page.locator('.food').first()).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 120));
  await expect(page.getByRole('status')).toHaveCount(0);
  await page.screenshot({ path: 'artifacts/screenshots/v020-food.png', scale: 'css' });
});
