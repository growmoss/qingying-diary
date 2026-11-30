import type {
  ActivityLevel,
  LocalDateString,
  MealBudgets,
  MealName,
  MealRatios,
  PlanResult,
  Profile,
} from "./types";

export const DEFAULT_MEAL_RATIOS: Readonly<MealRatios> = Object.freeze({
  breakfast: 30,
  lunch: 40,
  dinner: 30,
});
export const ACTIVITY_FACTORS: Readonly<Record<ActivityLevel, number>> =
  Object.freeze({
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
  });
export const KCAL_PER_KG_ESTIMATE = 7700;
/** Product guardrails, not medical thresholds or individualized dietary advice. */
export const PRODUCT_CALORIE_FLOORS = Object.freeze({
  male: 1500,
  female: 1200,
});
export const PLAN_DISCLAIMER =
  "仅供成年低风险用户做生活记录与粗略估算，不是医嘱。7700 千卡/公斤、活动系数及基础代谢公式不能预测真实减重速度；烹调、代谢适应和个体差异均会影响结果。";

const DAY_MS = 86_400_000;
const MEALS: readonly MealName[] = ["breakfast", "lunch", "dinner"];
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Strictly parse a LOCAL calendar date. Rejects rollover dates and timestamp strings. */
export function parseLocalDate(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (
    year < 1900 ||
    year > 9999 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  )
    return null;
  // Noon avoids ordinary daylight-saving transitions around local midnight.
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? date
    : null;
}

/** Format local components; deliberately never uses toISOString(). */
export function toLocalDate(date: Date = new Date()): LocalDateString {
  if (
    !(date instanceof Date) ||
    !Number.isFinite(date.getTime()) ||
    date.getFullYear() < 1900 ||
    date.getFullYear() > 9999
  ) {
    throw new RangeError("日期无效，须在 1900–9999 年之间");
  }
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateValue(value: Date | string): Date {
  if (value instanceof Date) return parseLocalDate(toLocalDate(value))!;
  const date = parseLocalDate(value);
  if (!date) throw new RangeError("请使用有效的本地日期 YYYY-MM-DD");
  return date;
}

/** Calendar-day distance, unaffected by 23/25-hour daylight-saving days. */
export function daysBetween(from: Date | string, to: Date | string): number {
  const a = dateValue(from);
  const b = dateValue(to);
  return (
    (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
      Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
    DAY_MS
  );
}

/** Local calendar addition. The original Date object is never mutated. */
export function addDays(value: Date | string, days: number): LocalDateString {
  if (!Number.isSafeInteger(days)) throw new RangeError("天数必须是安全整数");
  const date = dateValue(value);
  date.setDate(date.getDate() + days);
  return toLocalDate(date);
}

export function validMealRatios(value: unknown): value is MealRatios {
  if (!value || typeof value !== "object") return false;
  const ratios = value as MealRatios;
  return (
    MEALS.every(
      (key) =>
        typeof ratios[key] === "number" &&
        Number.isFinite(ratios[key]) &&
        ratios[key] > 0 &&
        ratios[key] <= 100,
    ) && Math.abs(ratios.breakfast + ratios.lunch + ratios.dinner - 100) < 1e-8
  );
}

/**
 * Split a rounded daily budget into integer kcal using largest remainders.
 * All three positive percentages must sum to 100; the outputs sum exactly to Math.round(total).
 */
export function mealBudget(
  total: number,
  ratios: MealRatios = DEFAULT_MEAL_RATIOS,
): MealBudgets {
  if (!Number.isFinite(total) || total < 0 || total > Number.MAX_SAFE_INTEGER)
    throw new RangeError("热量预算必须是非负有限数值");
  if (!validMealRatios(ratios))
    throw new RangeError("三餐比例须为正数，且合计为 100%");
  const roundedTotal = Math.round(total);
  // Normalize the tiny accepted floating-point sum error before allocating.
  const ratioSum = ratios.breakfast + ratios.lunch + ratios.dinner;
  const exact = MEALS.map((key) => roundedTotal * (ratios[key] / ratioSum));
  const portions = exact.map(Math.floor);
  const order = MEALS.map((_, i) => i).sort(
    (a, b) => exact[b] - portions[b] - (exact[a] - portions[a]) || a - b,
  );
  const remaining =
    roundedTotal - portions.reduce((sum, value) => sum + value, 0);
  for (let i = 0; i < remaining; i += 1) portions[order[i % order.length]] += 1;
  return { breakfast: portions[0], lunch: portions[1], dinner: portions[2] };
}

function emptyResult(): PlanResult {
  return {
    status: "invalid",
    bmi: null,
    targetBmi: null,
    bmr: null,
    tdee: null,
    dailyCalories: null,
    dailyDeficit: null,
    requiredDailyDeficit: null,
    maxDailyDeficit: null,
    daysToTarget: null,
    estimatedDays: null,
    suggestedTargetDate: null,
    isTargetTooFast: false,
    mealCalories: null,
    errors: [],
    warnings: [],
  };
}

function finiteInRange(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}

/**
 * Pure, repeatable estimate. Pass `now` explicitly to test or replay a local day.
 * No state is persisted and the profile is not mutated. Risk screening always precedes calorie advice.
 * The age >=65 cutoff and input ranges are conservative product choices, not clinical diagnoses.
 */
export function computePlan(
  profile: Profile,
  now: Date | string = new Date(),
): PlanResult {
  const result = emptyResult();
  if (!profile || typeof profile !== "object") {
    result.errors.push("请先填写个人资料");
    return result;
  }
  if (!finiteInRange(profile.age, 1, 120) || !Number.isInteger(profile.age))
    result.errors.push("年龄须为 1–120 岁的整数");
  if (!finiteInRange(profile.heightCm, 80, 250))
    result.errors.push("身高须为 80–250 厘米的有效数值");
  if (!finiteInRange(profile.weightKg, 20, 500))
    result.errors.push("当前体重须为 20–500 公斤的有效数值");
  if (!finiteInRange(profile.targetWeightKg, 20, 500))
    result.errors.push("目标体重须为 20–500 公斤的有效数值");
  if (profile.sex !== "male" && profile.sex !== "female")
    result.errors.push("请选择公式使用的男性或女性参数");
  if (!Object.prototype.hasOwnProperty.call(ACTIVITY_FACTORS, profile.activity))
    result.errors.push("请选择有效的活动水平");
  if (typeof profile.riskFlag !== "boolean")
    result.errors.push("请确认孕哺、饮食障碍、疾病等风险情况");
  if (!validMealRatios(profile.mealRatios))
    result.errors.push("三餐比例须为正数，且合计为 100%");
  const targetDate = parseLocalDate(profile.targetDate);
  if (!targetDate)
    result.errors.push("目标日期无效，请使用真实的本地日期 YYYY-MM-DD");
  let today: Date | null = null;
  try {
    today = dateValue(now);
  } catch {
    result.errors.push("当前日期无效");
  }
  if (profile.startDate !== undefined) {
    const startDate = parseLocalDate(profile.startDate);
    if (!startDate)
      result.errors.push("开始日期无效，请使用真实的本地日期 YYYY-MM-DD");
    else if (today && daysBetween(today, startDate) > 0)
      result.errors.push("开始日期不能晚于今天");
    if (startDate && targetDate && daysBetween(startDate, targetDate) < 0)
      result.errors.push("目标日期不能早于开始日期");
  }
  if (result.errors.length || !today || !targetDate) return result;

  result.bmi = profile.weightKg / (profile.heightCm / 100) ** 2;
  result.targetBmi = profile.targetWeightKg / (profile.heightCm / 100) ** 2;
  result.daysToTarget = daysBetween(today, targetDate);
  const riskWarnings: string[] = [];
  if (profile.age < 18)
    riskWarnings.push(
      "未满 18 岁：不适用本产品成人减重公式和成人 BMI 分界，仅记录；请由监护人与专业人员评估。",
    );
  if (profile.age >= 65)
    riskWarnings.push(
      "65 岁及以上：本产品保守关闭自动减重与热量建议，仅记录，请先咨询专业人员。",
    );
  if (profile.riskFlag)
    riskWarnings.push(
      "存在孕哺、饮食障碍或疾病等风险：仅记录，不生成自动饮食或减重建议，请咨询专业人员。",
    );
  if (result.bmi < 18.5 && profile.age >= 18)
    riskWarnings.push("当前 BMI 低于 18.5：关闭自动减重与热量建议，仅记录。");
  if (result.targetBmi < 18.5 && profile.age >= 18)
    riskWarnings.push(
      "目标 BMI 低于 18.5：此目标不生成计划，请勿通过节食追求偏低体重。",
    );
  if (profile.targetWeightKg > profile.weightKg)
    riskWarnings.push(
      "目标体重高于当前体重：本产品不生成增重建议，可继续记录或将目标设为维持。",
    );
  if (riskWarnings.length) {
    result.status = "record-only";
    result.warnings = riskWarnings;
    return result;
  }

  // The original adult Mifflin–St Jeor sex-specific constants, kcal/day.
  result.bmr =
    10 * profile.weightKg +
    6.25 * profile.heightCm -
    5 * profile.age +
    (profile.sex === "male" ? 5 : -161);
  result.tdee = result.bmr * ACTIVITY_FACTORS[profile.activity];
  const floor = Math.max(result.bmr, PRODUCT_CALORIE_FLOORS[profile.sex]);
  // Round UP intake so integer display never undercuts BMR, product floor, or deficit ceiling.
  const minimumBudget = Math.ceil(
    Math.max(floor, result.tdee - Math.min(500, result.tdee * 0.2)),
  );
  result.maxDailyDeficit = Math.max(0, result.tdee - minimumBudget);
  result.warnings.push(
    "基础代谢与日消耗是公式估算。男性 1500 / 女性 1200 千卡及不低于 BMR 仅为本产品保守下限，并非医嘱或适用于所有人的安全保证。",
  );
  result.warnings.push(
    "若活动水平、身体状况或体重变化，请重新评估；不建议以额外运动抵扣进食，也不要把预算当成必须吃满或严格禁食的规则。",
  );

  const weightToLose = profile.weightKg - profile.targetWeightKg;
  if (weightToLose === 0) {
    if (floor > result.tdee) {
      result.status = "record-only";
      result.warnings.push(
        "估算维持消耗低于本产品热量下限，无法给出可靠的维持预算；仅记录，请咨询专业人员。",
      );
      return result;
    }
    result.status = "maintain";
    result.dailyCalories = Math.ceil(result.tdee);
    result.dailyDeficit = 0;
    result.requiredDailyDeficit = 0;
    result.estimatedDays = 0;
    result.mealCalories = mealBudget(result.dailyCalories, profile.mealRatios);
    return result;
  }

  const totalDeficit = weightToLose * KCAL_PER_KG_ESTIMATE;
  result.requiredDailyDeficit =
    result.daysToTarget > 0 ? totalDeficit / result.daysToTarget : null;
  result.isTargetTooFast =
    result.daysToTarget <= 0 ||
    (result.requiredDailyDeficit ?? 0) > result.maxDailyDeficit;
  result.warnings.push(
    "7700 千卡/公斤仅是粗略换算；水分波动、代谢适应与个体差异使日期预测并不可靠，结果不是达标承诺。",
  );

  if (result.maxDailyDeficit <= 0) {
    result.status = "record-only";
    result.warnings.push(
      "在不低于 BMR 和本产品热量下限的前提下，没有可用减重赤字；仅记录，不生成减重预算或虚构建议日期。",
    );
    return result;
  }

  const proposedDeficit = Math.min(
    result.requiredDailyDeficit ?? result.maxDailyDeficit,
    result.maxDailyDeficit,
  );
  result.dailyCalories = Math.ceil(
    Math.max(minimumBudget, result.tdee - proposedDeficit),
  );
  result.dailyDeficit = Math.max(0, result.tdee - result.dailyCalories);
  if (result.dailyDeficit <= 0) {
    result.status = "maintain";
    result.warnings.push(
      "目标变化小于整数热量预算的估算精度，按维持预算展示；不推算减重日期。",
    );
    result.mealCalories = mealBudget(result.dailyCalories, profile.mealRatios);
    return result;
  }

  result.status = "lose";
  result.estimatedDays = Math.ceil(totalDeficit / result.dailyDeficit);
  try {
    result.suggestedTargetDate = addDays(today, result.estimatedDays);
  } catch {
    result.warnings.push(
      "估算日期超出可显示范围，不展示建议日期，请调整目标。",
    );
  }
  if (result.isTargetTooFast) {
    result.warnings.push(
      result.daysToTarget <= 0
        ? "目标日期已到或已过，无法按该期限减重。已按保守赤字重新估算，请延后目标日期。"
        : "目标时间过短，所需赤字超过本产品保守上限。不会进一步降低预算；请参考建议日期延长周期。",
    );
  }
  result.mealCalories = mealBudget(result.dailyCalories, profile.mealRatios);
  return result;
}
