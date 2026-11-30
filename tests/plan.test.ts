import test from "node:test";
import assert from "node:assert/strict";
import {
  ACTIVITY_FACTORS,
  DEFAULT_MEAL_RATIOS,
  PRODUCT_CALORIE_FLOORS,
  addDays,
  computePlan,
  daysBetween,
  mealBudget,
  parseLocalDate,
  toLocalDate,
  validMealRatios,
} from "../src/domain/plan";
import type { ActivityLevel, Profile } from "../src/domain/types";
import { FOODS, FOOD_DATA_NOTE } from "../src/data/foods";

const NOW = "2026-12-01";
const BASE: Profile = {
  age: 30,
  heightCm: 175,
  weightKg: 80,
  targetWeightKg: 75,
  targetDate: "2027-06-01",
  startDate: NOW,
  sex: "male",
  activity: "light",
  riskFlag: false,
  mealRatios: { ...DEFAULT_MEAL_RATIOS },
};
function profile(patch: Partial<Profile> = {}): Profile {
  return { ...BASE, mealRatios: { ...BASE.mealRatios }, ...patch };
}
function close(actual: number | null, expected: number): void {
  assert.notEqual(actual, null);
  assert.ok(Math.abs(actual! - expected) < 1e-8, `${actual} != ${expected}`);
}

test("adult male BMR, activity TDEE and requested deficit follow documented formulas", () => {
  const p = computePlan(profile(), NOW);
  assert.equal(p.status, "lose");
  close(p.bmr, 10 * 80 + 6.25 * 175 - 5 * 30 + 5);
  close(p.tdee, p.bmr! * 1.375);
  close(p.bmi, 80 / 1.75 ** 2);
  close(p.requiredDailyDeficit, (5 * 7700) / daysBetween(NOW, BASE.targetDate));
  assert.equal(p.isTargetTooFast, false);
  assert.ok(p.dailyCalories! >= p.bmr!);
  assert.ok(p.estimatedDays! >= p.daysToTarget!);
  assert.ok(p.suggestedTargetDate);
});

test("adult female formula uses the -161 constant and correct activity coefficients", () => {
  for (const activity of Object.keys(ACTIVITY_FACTORS) as ActivityLevel[]) {
    const p = computePlan(profile({ sex: "female", activity }), NOW);
    close(p.bmr, 10 * 80 + 6.25 * 175 - 5 * 30 - 161);
    close(p.tdee, p.bmr! * ACTIVITY_FACTORS[activity]);
  }
});

test("an urgent target is visibly flagged and gets a later conservative date", () => {
  const p = computePlan(profile({ targetDate: addDays(NOW, 1) }), NOW);
  assert.equal(p.status, "lose");
  assert.equal(p.isTargetTooFast, true);
  close(p.requiredDailyDeficit, 38500);
  assert.ok(p.dailyDeficit! <= 500);
  assert.ok(p.dailyDeficit! <= p.tdee! * 0.2);
  assert.ok(p.dailyCalories! >= p.bmr!);
  assert.ok(daysBetween(addDays(NOW, 1), p.suggestedTargetDate!) > 0);
  assert.ok(p.warnings.some((warning) => warning.includes("时间过短")));
});

test("current and target underweight BMI never receive calorie or meal advice", () => {
  for (const patch of [
    { weightKg: 50, targetWeightKg: 49 },
    { targetWeightKg: 50 },
  ]) {
    const p = computePlan(profile(patch), NOW);
    assert.equal(p.status, "record-only");
    assert.equal(p.dailyCalories, null);
    assert.equal(p.mealCalories, null);
    assert.equal(p.bmr, null);
    assert.equal(p.suggestedTargetDate, null);
    assert.ok(p.warnings.some((warning) => warning.includes("BMI 低于 18.5")));
  }
});

test("exact adult BMI 18.5 is not blocked by rounded display values", () => {
  const p = computePlan(
    profile({ heightCm: 200, weightKg: 74, targetWeightKg: 74 }),
    NOW,
  );
  close(p.bmi, 18.5);
  assert.equal(p.status, "maintain");
  const lower = computePlan(
    profile({ heightCm: 200, weightKg: 74, targetWeightKg: 73.999 }),
    NOW,
  );
  assert.equal(lower.status, "record-only");
});

test("minors, older adults and risk flags are recording-only even for maintenance", () => {
  for (const patch of [
    { age: 17 },
    { age: 1 },
    { age: 65 },
    { age: 120 },
    { riskFlag: true },
  ]) {
    for (const targetWeightKg of [75, 80]) {
      const p = computePlan(profile({ ...patch, targetWeightKg }), NOW);
      assert.equal(p.status, "record-only");
      assert.equal(p.dailyCalories, null);
      assert.equal(p.requiredDailyDeficit, null);
      assert.equal(p.mealCalories, null);
      assert.equal(p.bmr, null);
    }
  }
  assert.equal(computePlan(profile({ age: 18 }), NOW).status, "lose");
  assert.equal(computePlan(profile({ age: 64 }), NOW).status, "lose");
});

test("a higher target weight never generates a weight-gain recommendation", () => {
  const p = computePlan(profile({ targetWeightKg: 85 }), NOW);
  assert.equal(p.status, "record-only");
  assert.equal(p.dailyCalories, null);
  assert.equal(p.dailyDeficit, null);
  assert.ok(p.warnings.some((warning) => warning.includes("不生成增重建议")));
});

test("normal maintenance is supported without a deficit or fabricated date", () => {
  const p = computePlan(profile({ targetWeightKg: 80, targetDate: NOW }), NOW);
  assert.equal(p.status, "maintain");
  assert.equal(p.dailyDeficit, 0);
  assert.equal(p.requiredDailyDeficit, 0);
  assert.equal(p.estimatedDays, 0);
  assert.equal(p.suggestedTargetDate, null);
  assert.equal(p.dailyCalories, Math.ceil(p.tdee!));
  assert.equal(p.isTargetTooFast, false);
  assert.ok(p.mealCalories);
});

test("product floors and BMR constrain budgets without creating a surplus for loss", () => {
  for (const sex of ["male", "female"] as const) {
    for (const age of [18, 40, 64]) {
      for (const heightCm of [145, 165, 185, 205]) {
        for (const activity of Object.keys(
          ACTIVITY_FACTORS,
        ) as ActivityLevel[]) {
          const weightKg = 25 * (heightCm / 100) ** 2;
          const p = computePlan(
            profile({
              sex,
              age,
              heightCm,
              weightKg,
              targetWeightKg: weightKg - 2,
              activity,
              targetDate: addDays(NOW, 1),
            }),
            NOW,
          );
          if (p.status === "record-only") {
            assert.equal(p.dailyCalories, null);
            assert.equal(p.suggestedTargetDate, null);
            continue;
          }
          assert.equal(p.status, "lose");
          assert.ok(p.dailyCalories! >= PRODUCT_CALORIE_FLOORS[sex]);
          assert.ok(p.dailyCalories! >= p.bmr!);
          assert.ok(p.dailyCalories! < p.tdee!);
          assert.ok(p.dailyDeficit! <= Math.min(500, p.tdee! * 0.2) + 1e-8);
          assert.ok(p.dailyDeficit! <= p.maxDailyDeficit! + 1e-8);
        }
      }
    }
  }
});

test("when product floor exceeds estimated expenditure, neither loss nor gain is recommended", () => {
  for (const targetWeightKg of [40, 45]) {
    const p = computePlan(
      profile({
        sex: "female",
        age: 64,
        heightCm: 145,
        weightKg: 45,
        targetWeightKg,
        activity: "sedentary",
      }),
      NOW,
    );
    assert.equal(p.status, "record-only");
    assert.equal(p.dailyCalories, null);
    assert.equal(p.mealCalories, null);
    assert.equal(p.suggestedTargetDate, null);
  }
});

test("expired and same-day loss deadlines are not divided by zero or made negative", () => {
  for (const targetDate of [NOW, addDays(NOW, -2)]) {
    const p = computePlan(
      profile({ targetDate, startDate: "2026-01-01" }),
      NOW,
    );
    assert.equal(p.status, "lose");
    assert.equal(p.isTargetTooFast, true);
    assert.equal(p.requiredDailyDeficit, null);
    assert.ok(p.dailyDeficit! > 0);
    assert.ok(daysBetween(NOW, p.suggestedTargetDate!) > 0);
    assert.ok(p.warnings.some((warning) => warning.includes("已到或已过")));
  }
});

test("invalid numeric values are rejected, not coerced or silently clamped", () => {
  const patches: Partial<Profile>[] = [
    { age: 0 },
    { age: -1 },
    { age: 121 },
    { age: 29.5 },
    { age: NaN },
    { heightCm: 0 },
    { heightCm: 79 },
    { heightCm: 251 },
    { heightCm: Infinity },
    { weightKg: -1 },
    { weightKg: 501 },
    { weightKg: NaN },
    { targetWeightKg: 0 },
    { targetWeightKg: Infinity },
    { age: "30" as unknown as number },
    { weightKg: "80" as unknown as number },
    { riskFlag: undefined as unknown as boolean },
    { sex: "other" as Profile["sex"] },
    { activity: "toString" as ActivityLevel },
  ];
  for (const patch of patches) {
    const p = computePlan(profile(patch), NOW);
    assert.equal(p.status, "invalid", JSON.stringify(patch));
    assert.ok(p.errors.length > 0);
    assert.equal(p.dailyCalories, null);
    assert.equal(p.mealCalories, null);
  }
  assert.equal(computePlan(null as unknown as Profile, NOW).status, "invalid");
});

test("profile dates reject impossible dates, UTC timestamps and future start dates", () => {
  for (const targetDate of [
    "2027-02-29",
    "2026-13-01",
    "2026-04-31",
    "2026-1-1",
    "",
    "2026-12-01T00:00:00Z",
  ]) {
    assert.equal(
      computePlan(profile({ targetDate }), NOW).status,
      "invalid",
      targetDate,
    );
  }
  assert.equal(
    computePlan(profile({ startDate: addDays(NOW, 1) }), NOW).status,
    "invalid",
  );
  assert.equal(
    computePlan(profile({ startDate: "2026-02-30" }), NOW).status,
    "invalid",
  );
  assert.equal(
    computePlan(profile({ startDate: NOW, targetDate: "2026-11-01" }), NOW)
      .status,
    "invalid",
  );
  assert.equal(computePlan(profile(), "2026-02-30").status, "invalid");
  assert.equal(computePlan(profile(), new Date(NaN)).status, "invalid");
});

test("startDate is optional and an old start does not change today’s current-weight calculation", () => {
  assert.deepEqual(
    computePlan(profile({ startDate: undefined }), NOW),
    computePlan(profile({ startDate: "2020-01-01" }), NOW),
  );
});

test("strict local helpers handle leap years, rollover and local midnight without UTC shifting", () => {
  assert.equal(toLocalDate(parseLocalDate("2028-02-29")!), "2028-02-29");
  assert.equal(parseLocalDate("2027-02-29"), null);
  assert.equal(parseLocalDate("2026-04-31"), null);
  assert.equal(parseLocalDate("0099-01-01"), null);
  assert.equal(parseLocalDate("2026-12-01T00:00:00Z"), null);
  assert.equal(parseLocalDate(20261201), null);
  const nearMidnight = new Date(2026, 11, 1, 0, 5);
  assert.equal(toLocalDate(nearMidnight), NOW);
  assert.equal(daysBetween("2028-02-28", "2028-03-01"), 2);
  assert.equal(daysBetween("2027-03-01", "2027-02-28"), -1);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
  assert.throws(() => addDays(NOW, 0.5), RangeError);
  assert.throws(() => daysBetween("2026-02-30", NOW), RangeError);
  assert.throws(() => toLocalDate(new Date(NaN)), RangeError);
  assert.throws(() => addDays("9999-12-31", 1), RangeError);
  const timestamp = nearMidnight.getTime();
  addDays(nearMidnight, 2);
  assert.equal(nearMidnight.getTime(), timestamp);
});

test("calendar days remain correct across daylight-saving and west-of-UTC local dates", () => {
  const original = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    assert.equal(toLocalDate(new Date(2026, 10, 30, 23, 30)), "2026-11-30");
    assert.equal(daysBetween("2026-03-07", "2026-03-09"), 2);
    assert.equal(daysBetween("2026-10-31", "2026-11-02"), 2);
    assert.equal(addDays("2026-03-08", 1), "2026-03-09");
    assert.equal(toLocalDate(parseLocalDate(NOW)!), NOW);
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});

test("default/custom meal allocations sum exactly to the rounded daily budget", () => {
  assert.deepEqual(mealBudget(2000), {
    breakfast: 600,
    lunch: 800,
    dinner: 600,
  });
  assert.deepEqual(mealBudget(2000, { breakfast: 25, lunch: 45, dinner: 30 }), {
    breakfast: 500,
    lunch: 900,
    dinner: 600,
  });
  for (const total of [0, 1, 2, 1234, 1501, 2000.6, 2345, 9000]) {
    for (const ratios of [
      DEFAULT_MEAL_RATIOS,
      { breakfast: 33.3, lunch: 33.3, dinner: 33.4 },
    ]) {
      const meals = mealBudget(total, ratios);
      assert.equal(
        meals.breakfast + meals.lunch + meals.dinner,
        Math.round(total),
      );
      assert.ok(
        Object.values(meals).every((n) => Number.isInteger(n) && n >= 0),
      );
    }
  }
  const p = computePlan(
    profile({ mealRatios: { breakfast: 20, lunch: 45, dinner: 35 } }),
    NOW,
  );
  assert.deepEqual(
    p.mealCalories,
    mealBudget(p.dailyCalories!, { breakfast: 20, lunch: 45, dinner: 35 }),
  );
});

test("meal ratios reject invalid totals, missing meals, zero meals and nonfinite input", () => {
  for (const ratios of [
    { breakfast: 30, lunch: 40, dinner: 20 },
    { breakfast: 0, lunch: 50, dinner: 50 },
    { breakfast: -10, lunch: 50, dinner: 60 },
    { breakfast: NaN, lunch: 40, dinner: 30 },
    { breakfast: Infinity, lunch: 40, dinner: 30 },
    { breakfast: "30", lunch: 40, dinner: 30 },
    { breakfast: 30, lunch: 40 },
    null,
  ]) {
    const mealRatios = ratios as unknown as Profile["mealRatios"];
    assert.equal(validMealRatios(mealRatios), false);
    assert.throws(() => mealBudget(2000, mealRatios), RangeError);
    assert.equal(computePlan(profile({ mealRatios }), NOW).status, "invalid");
  }
  for (const total of [-1, Infinity, NaN])
    assert.throws(() => mealBudget(total), RangeError);
});

test("repeated calculations are deterministic and never mutate frozen inputs", () => {
  const frozen = Object.freeze({
    ...profile(),
    mealRatios: Object.freeze({ ...BASE.mealRatios }),
  });
  const now = new Date(2026, 11, 1, 23, 59);
  const before = JSON.stringify(frozen);
  const nowTimestamp = now.getTime();
  const first = computePlan(frozen, now);
  assert.deepEqual(computePlan(frozen, now), first);
  assert.deepEqual(computePlan(frozen, NOW), first);
  assert.equal(JSON.stringify(frozen), before);
  assert.equal(now.getTime(), nowTimestamp);
  first.warnings.push("mutated consumer result");
  assert.ok(
    !computePlan(frozen, NOW).warnings.includes("mutated consumer result"),
  );
});

test("expanded catalogue has unique source-backed entries with explicit limits", () => {
  assert.ok(FOODS.length >= 2000);
  assert.equal(new Set(FOODS.map((food) => food.id)).size, FOODS.length);
  for (const food of FOODS) {
    assert.ok(
      food.name &&
        food.name.length <= 140 &&
        food.category &&
        food.servingLabel,
    );
    assert.ok(
      food.source.name &&
        food.source.url.startsWith("https://") &&
        food.source.accessedAt &&
        food.region &&
        food.note,
    );
    assert.ok(food.kcalPer100g !== null || food.kcalPerServing !== null);
    if (food.kcalPer100g !== null)
      assert.ok(
        Number.isFinite(food.kcalPer100g) &&
          food.kcalPer100g >= 0 &&
          food.kcalPer100g <= 1000,
      );
    if (food.kcalPerServing !== null)
      assert.ok(
        Number.isFinite(food.kcalPerServing) &&
          food.kcalPerServing >= 0 &&
          food.kcalPerServing <= 10000,
      );
    if (food.servingGrams !== null)
      assert.ok(
        Number.isFinite(food.servingGrams) &&
          food.servingGrams > 0 &&
          food.servingGrams <= 10000,
      );
  }
  assert.match(FOOD_DATA_NOTE, /来源/);
  assert.match(FOOD_DATA_NOTE, /地区/);
  assert.match(FOOD_DATA_NOTE, /烹调/);
});
