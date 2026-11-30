import test from "node:test";
import assert from "node:assert/strict";
import { emptyData, validateBackup, MAX_BACKUP_BYTES } from "../src/store";
import { addDays, toLocalDate } from "../src/domain/plan";
const profile = {
  age: 30,
  heightCm: 165,
  weightKg: 65,
  targetWeightKg: 60,
  targetDate: addDays(toLocalDate(), 120),
  sex: "female" as const,
  activity: "light" as const,
  riskFlag: false,
  mealRatios: { breakfast: 30, lunch: 40, dinner: 30 },
};
test("valid backup round trips with photographs and favorites", () => {
  const data = emptyData();
  data.profile = profile;
  data.entries = [
    {
      id: "1",
      date: "2026-11-30",
      meal: "lunch",
      name: "米饭",
      calories: 200,
      grams: 150,
      createdAt: "2026-11-30T12:00:00",
      photo: "data:image/jpeg;base64,YQ==",
    },
  ];
  data.favorites = [{ id: "f", name: "米饭", calories: 200, grams: 150 }];
  assert.deepEqual(validateBackup(JSON.parse(JSON.stringify(data))), data);
});
test("fractional age and invalid ratios are rejected", () => {
  for (const patch of [
    { age: 30.5 },
    { mealRatios: { breakfast: 30, lunch: 40, dinner: 30.001 } },
  ])
    assert.throws(
      () =>
        validateBackup({ ...emptyData(), profile: { ...profile, ...patch } }),
      /计划设置无效/,
    );
});
test("rejects repeated workout key and duplicate records", () => {
  const workout = {
    date: "2026-11-30",
    videoId: "bv1",
    title: "步行",
    minutes: 10,
  };
  assert.throws(
    () => validateBackup({ ...emptyData(), workouts: [workout, workout] }),
    /重复/,
  );
});
test("record limits reject excessive data before persistence", () => {
  assert.throws(
    () =>
      validateBackup({
        ...emptyData(),
        favorites: Array.from({ length: 1001 }, (_, i) => ({
          id: String(i),
          name: "食物",
          calories: 1,
        })),
      }),
    /记录数超出/,
  );
});
test("unsafe photo URLs, impossible dates and nonfinite calories are rejected", () => {
  const entry = {
    id: "1",
    date: "2026-11-30",
    meal: "lunch",
    name: "食物",
    calories: 100,
    createdAt: "2026-11-30T12:00:00",
  };
  for (const patch of [
    { photo: "https://tracker.example/photo.jpg" },
    { photo: "data:image/svg+xml;base64,YQ==" },
    { date: "2026-02-30" },
    { calories: Infinity },
    { calories: -1 },
  ])
    assert.throws(() =>
      validateBackup({ ...emptyData(), entries: [{ ...entry, ...patch }] }),
    );
});
test("mutating imported data does not mutate input", () => {
  const d = emptyData();
  const clean = validateBackup(d);
  clean.weights.push({ date: "2026-11-30", kg: 65 });
  assert.equal(d.weights.length, 0);
});
test("valid stored profile remains readable when device clock is before its start date", () => {
  const p = { ...profile, startDate: addDays(toLocalDate(), 1) };
  assert.doesNotThrow(() => validateBackup({ ...emptyData(), profile: p }));
});
test("v0.2 serving metadata roundtrips without mass and keeps v0.1 backups compatible", () => {
  const entry = {
    id: "new-brand",
    date: "2026-11-30",
    meal: "lunch",
    name: "测试汉堡",
    calories: 500,
    createdAt: "2026-11-30T12:00:00",
    portionLabel: "1 × 1个",
    foodId: "mcd-cn-test",
  };
  const result = validateBackup({ ...emptyData(), entries: [entry] });
  assert.equal(result.entries[0].grams, undefined);
  assert.equal(result.entries[0].portionLabel, "1 × 1个");
  assert.equal(result.entries[0].calories, 500);
  assert.doesNotThrow(() =>
    validateBackup({
      ...emptyData(),
      entries: [{ ...entry, portionLabel: undefined, foodId: undefined }],
    }),
  );
  assert.throws(() =>
    validateBackup({
      ...emptyData(),
      entries: [{ ...entry, portionLabel: 123 }],
    }),
  );
});
test("backup import limit matches persisted size limit", () => {
  assert.equal(MAX_BACKUP_BYTES, 100 * 1024 * 1024);
});
