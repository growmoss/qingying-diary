import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { addDays, computePlan } from "../src/domain/plan";
import type { Profile } from "../src/domain/types";
import { getTargetPace } from "../src/domain/targetPace";
import { TargetPace } from "../src/TargetPace";

const NOW = "2026-12-01";
const BASE: Profile = {
  age: 30,
  heightCm: 175,
  weightKg: 80,
  targetWeightKg: 75,
  targetDate: addDays(NOW, 100),
  startDate: "2026-01-01",
  sex: "male",
  activity: "light",
  riskFlag: false,
  mealRatios: { breakfast: 30, lunch: 40, dinner: 30 },
};

function profile(patch: Partial<Profile> = {}): Profile {
  return { ...BASE, mealRatios: { ...BASE.mealRatios }, ...patch };
}

function close(actual: number | null, expected: number): void {
  assert.notEqual(actual, null);
  assert.ok(Math.abs(actual! - expected) < 1e-10, `${actual} != ${expected}`);
}

function render(p: Profile = profile(), compact = false): string {
  return renderToStaticMarkup(
    createElement(TargetPace, { profile: p, now: NOW, compact }),
  );
}

test("80 to 75 in 100 days requires 0.05 kg/day and 0.35 kg/week", () => {
  const pace = getTargetPace(profile(), NOW);
  assert.equal(pace.status, "lose");
  assert.equal(pace.remainingKg, 5);
  assert.equal(pace.remainingDays, 100);
  close(pace.requiredKgPerDay, 0.05);
  close(pace.requiredKgPerWeek, 0.35);
  assert.equal(pace.isTargetTooFast, false);
});

test("remaining days exclude an extra today and never use the initial start date", () => {
  const tomorrow = profile({ targetDate: addDays(NOW, 1) });
  assert.equal(getTargetPace(tomorrow, NOW).remainingDays, 1);
  assert.equal(getTargetPace(tomorrow, NOW).requiredKgPerDay, 5);
  const oldStart = getTargetPace(profile({ startDate: "2020-01-01" }), NOW);
  const todayStart = getTargetPace(profile({ startDate: NOW }), NOW);
  const noStart = getTargetPace(profile({ startDate: undefined }), NOW);
  assert.deepEqual(oldStart, todayStart);
  assert.deepEqual(oldStart, noStart);
  const updatedWeight = getTargetPace(profile({ weightKg: 78 }), NOW);
  close(updatedWeight.requiredKgPerDay, 3 / 100);
  const fiftyDaysLater = getTargetPace(
    profile({ weightKg: 78 }),
    addDays(NOW, 50),
  );
  assert.equal(fiftyDaysLater.remainingDays, 50);
  close(fiftyDaysLater.requiredKgPerDay, 3 / 50);
});

test("same-day and expired loss deadlines never divide by zero or return negative pace", () => {
  for (const [targetDate, status] of [
    [NOW, "same-day"],
    [addDays(NOW, -1), "expired"],
  ] as const) {
    const pace = getTargetPace(profile({ targetDate }), NOW);
    assert.equal(pace.status, status);
    assert.equal(pace.remainingKg, 5);
    assert.equal(pace.remainingDays, 0);
    assert.equal(pace.requiredKgPerDay, null);
    assert.equal(pace.requiredKgPerWeek, null);
    assert.equal(pace.isTargetTooFast, true);
  }
});

test("maintenance is zero even without a future deadline; higher targets have no negative loss pace", () => {
  for (const targetDate of [NOW, addDays(NOW, -1), addDays(NOW, 100)]) {
    const pace = getTargetPace(
      profile({ targetDate, targetWeightKg: 80 }),
      NOW,
    );
    assert.equal(pace.status, "maintain");
    assert.equal(pace.remainingKg, 0);
    assert.equal(pace.requiredKgPerDay, 0);
    assert.equal(pace.requiredKgPerWeek, 0);
    assert.equal(pace.isTargetTooFast, false);
  }
  const above = getTargetPace(profile({ targetWeightKg: 85 }), NOW);
  assert.equal(above.status, "record-only");
  assert.equal(above.remainingKg, 0);
  assert.equal(above.requiredKgPerDay, null);
  assert.equal(above.requiredKgPerWeek, null);
});

test("risk screening exactly follows computePlan and suppresses numeric pace even for maintenance", () => {
  const patches: Partial<Profile>[] = [
    { age: 17 },
    { age: 65 },
    { age: 120 },
    { riskFlag: true },
    { weightKg: 50, targetWeightKg: 49 },
    { targetWeightKg: 50 },
  ];
  for (const patch of patches) {
    for (const p of [
      profile(patch),
      profile({ ...patch, targetWeightKg: patch.weightKg ?? 80 }),
    ]) {
      const plan = computePlan(p, NOW);
      // A low target alone becomes normal maintenance when replaced with current weight.
      if (plan.status !== "record-only") continue;
      const pace = getTargetPace(p, NOW);
      assert.equal(pace.status, "record-only");
      assert.equal(pace.requiredKgPerDay, null);
      assert.equal(pace.requiredKgPerWeek, null);
      assert.deepEqual(pace.warnings, plan.warnings);
    }
  }
  for (const age of [18, 64]) {
    assert.equal(getTargetPace(profile({ age }), NOW).status, "lose");
  }
  const exactBmi = profile({ heightCm: 200, weightKg: 75, targetWeightKg: 74 });
  assert.equal(getTargetPace(exactBmi, NOW).status, "lose");
  assert.equal(
    getTargetPace({ ...exactBmi, targetWeightKg: 73.999 }, NOW).status,
    "record-only",
  );
});

test("no-available-budget record-only plans do not turn into an exhortation to lose weight", () => {
  const p = profile({
    sex: "female",
    age: 64,
    heightCm: 145,
    weightKg: 45,
    targetWeightKg: 40,
    activity: "sedentary",
  });
  assert.equal(computePlan(p, NOW).status, "record-only");
  const pace = getTargetPace(p, NOW);
  assert.equal(pace.status, "record-only");
  assert.equal(pace.requiredKgPerDay, null);
  assert.equal(pace.requiredKgPerWeek, null);
});

test("invalid profiles, impossible dates and nonfinite values are suppressed", () => {
  const patches: Partial<Profile>[] = [
    { weightKg: NaN },
    { weightKg: Infinity },
    { weightKg: -1 },
    { targetWeightKg: 0 },
    { targetWeightKg: Infinity },
    { heightCm: 0 },
    { age: 0 },
    { age: 30.5 },
    { riskFlag: undefined as unknown as boolean },
    { mealRatios: { breakfast: 0, lunch: 50, dinner: 50 } },
    { targetDate: "2027-02-29" },
    { targetDate: "2026-04-31" },
    { targetDate: "" },
    { targetDate: "2027-01-01T00:00:00Z" },
    { startDate: "not-a-date" },
    { startDate: addDays(NOW, 1) },
  ];
  for (const p of [...patches.map(profile), null as unknown as Profile]) {
    const pace = getTargetPace(p, NOW);
    assert.equal(pace.status, "invalid");
    assert.equal(pace.remainingKg, null);
    assert.equal(pace.remainingDays, null);
    assert.equal(pace.requiredKgPerDay, null);
    assert.equal(pace.requiredKgPerWeek, null);
    assert.ok(pace.errors.length);
  }
  for (const now of ["2026-02-30", "2026-12-01T00:00:00Z", new Date(NaN)]) {
    assert.equal(getTargetPace(profile(), now).status, "invalid");
  }
});

test("Date inputs use local calendar components, including DST and leap days", () => {
  const original = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    const dates = [
      { now: new Date(2026, 2, 7, 23, 59), targetDate: "2026-03-09", days: 2 },
      { now: new Date(2026, 9, 31, 23, 59), targetDate: "2026-11-02", days: 2 },
      { now: new Date(2028, 1, 28, 0, 1), targetDate: "2028-03-01", days: 2 },
      {
        now: new Date(2026, 11, 31, 23, 59),
        targetDate: "2027-01-01",
        days: 1,
      },
    ];
    for (const { now, targetDate, days } of dates) {
      const pace = getTargetPace(profile({ targetDate }), now);
      assert.equal(pace.remainingDays, days);
      close(pace.requiredKgPerDay, 5 / days);
    }
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});

test("too-fast detection is inherited without modifying the existing calorie budget", () => {
  const p = profile({ targetDate: addDays(NOW, 1) });
  const before = computePlan(p, NOW);
  const pace = getTargetPace(p, NOW);
  assert.equal(pace.isTargetTooFast, before.isTargetTooFast);
  assert.equal(pace.isTargetTooFast, true);
  assert.equal(pace.requiredKgPerDay, 5);
  assert.deepEqual(computePlan(p, NOW), before);
});

test("small positive changes stay positive even when the calorie plan rounds to maintenance", () => {
  const p = profile({ targetWeightKg: 79.999 });
  assert.equal(computePlan(p, NOW).status, "maintain");
  const pace = getTargetPace(p, NOW);
  assert.equal(pace.status, "lose");
  assert.ok(pace.requiredKgPerDay! > 0 && pace.requiredKgPerDay! < 0.001);
  close(pace.requiredKgPerDay, (80 - 79.999) / 100);
  const html = render(p);
  assert.match(html, /&lt;0\.001/);
  assert.doesNotMatch(html, /class="target-pace__value">0\.000</);
});

test("component exposes formatted pace, numerator, days and unambiguous caveats", () => {
  const html = render();
  assert.match(html, /目标要求的平均速度/);
  assert.match(html, /0\.050/);
  assert.match(html, /0\.350/);
  assert.match(html, /当前 80 kg − 目标 75 kg = 剩余 5 kg/);
  assert.match(html, /剩余 100 个本地日历天/);
  assert.match(html, /不是每日体重承诺/);
  assert.match(html, /不是推荐速度或实际减重速度/);
  assert.match(html, /不按最初开始日期/);
  assert.match(render(profile(), true), /target-pace--compact/);
  const fast = render(profile({ targetDate: addDays(NOW, 1) }));
  assert.match(fast, /请延长周期，不额外削减热量预算/);
  assert.match(fast, /并非建议执行的速度/);
});

test("component never exposes numerical pace for risk, invalid or expired targets", () => {
  for (const patch of [
    { age: 17 },
    { age: 65 },
    { riskFlag: true },
    { targetWeightKg: 50 },
    { targetWeightKg: 85 },
    { targetDate: "2026-02-30" },
    { targetDate: NOW },
    { targetDate: addDays(NOW, -1) },
  ]) {
    const html = render(profile(patch));
    assert.doesNotMatch(html, /target-pace__value/);
    assert.doesNotMatch(html, /NaN|Infinity/);
  }
  assert.match(render(profile({ age: 17 })), /仅记录模式/);
  assert.match(render(profile({ targetDate: NOW })), /目标日期就是今天/);
  assert.match(
    render(profile({ targetDate: addDays(NOW, -1) })),
    /目标日期已经过去/,
  );
  assert.match(render(profile({ targetWeightKg: 80 })), /无需继续减重/);
});

test("calculation is deterministic and never mutates profile, dates or shared result arrays", () => {
  const p = Object.freeze({
    ...profile(),
    mealRatios: Object.freeze({ ...BASE.mealRatios }),
  });
  const now = new Date(2026, 11, 1, 23, 59);
  const timestamp = now.getTime();
  const before = JSON.stringify(p);
  const first = getTargetPace(p, now);
  assert.deepEqual(first, getTargetPace(p, NOW));
  assert.deepEqual(first, getTargetPace(p, now));
  assert.equal(now.getTime(), timestamp);
  assert.equal(JSON.stringify(p), before);
  first.warnings.push("consumer mutation");
  assert.ok(!getTargetPace(p, now).warnings.includes("consumer mutation"));
});
