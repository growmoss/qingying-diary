/** All dates are local calendar dates in YYYY-MM-DD format, never UTC timestamps. */
export type LocalDateString = string;
export type Sex = "male" | "female";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active";
export type MealName = "breakfast" | "lunch" | "dinner";

/** Percentages, not fractions. Each must be positive and their sum must be 100. */
export interface MealRatios {
  breakfast: number;
  lunch: number;
  dinner: number;
}

export type MealBudgets = Record<MealName, number>;

export interface Profile {
  age: number;
  heightCm: number;
  /** Current weight; on first use this is also the starting weight. */
  weightKg: number;
  targetWeightKg: number;
  targetDate: LocalDateString;
  /** Optional informational start date; calculations use the current weight and now. */
  startDate?: LocalDateString;
  sex: Sex;
  activity: ActivityLevel;
  /** Pregnancy/nursing, eating-disorder history, relevant illness or other medical risk. */
  riskFlag: boolean;
  mealRatios: MealRatios;
}

export type PlanStatus = "invalid" | "record-only" | "maintain" | "lose";

export interface PlanResult {
  status: PlanStatus;
  bmi: number | null;
  targetBmi: number | null;
  /** Mifflin-St Jeor estimate, kcal/day. Never a measured metabolic rate. */
  bmr: number | null;
  /** Activity-factor estimate, kcal/day. */
  tdee: number | null;
  /** Integer kcal/day. Null means automatic calorie advice is disabled. */
  dailyCalories: number | null;
  dailyDeficit: number | null;
  /** Deadline demand, not a recommendation; null for an expired loss deadline. */
  requiredDailyDeficit: number | null;
  /** Actual feasible ceiling after the BMR and product calorie floors are applied. */
  maxDailyDeficit: number | null;
  daysToTarget: number | null;
  /** Rough days at the proposed deficit, not a guaranteed physiological prediction. */
  estimatedDays: number | null;
  suggestedTargetDate: LocalDateString | null;
  isTargetTooFast: boolean;
  mealCalories: MealBudgets | null;
  errors: string[];
  warnings: string[];
}

export type FoodCategory =
  | "主食"
  | "肉蛋鱼"
  | "奶豆类"
  | "蔬菜"
  | "水果"
  | "零食饮品"
  | "调味油脂"
  | "常见菜肴"
  | "品牌餐饮";

export interface FoodSource {
  name: string;
  url: string;
  accessedAt: string;
  publishedAt?: string;
  kind: "government" | "brand-official" | "secondary";
}
export interface Food {
  id: string;
  name: string;
  category: FoodCategory;
  /** Only known mass-based values; never infer grams from a cup or piece. */
  kcalPer100g: number | null;
  servingGrams: number | null;
  kcalPerServing: number | null;
  servingLabel: string;
  servingUnit: string;
  brand?: string;
  region: string;
  aliases: string[];
  source: FoodSource;
  note: string;
}
