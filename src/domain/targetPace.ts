import { computePlan } from "./plan";
import type { Profile } from "./types";

export type TargetPaceStatus =
  "invalid" | "record-only" | "maintain" | "same-day" | "expired" | "lose";

export interface TargetPaceResult {
  status: TargetPaceStatus;
  /** Current weight minus target weight, floored at zero; null for invalid input. */
  remainingKg: number | null;
  /** Local calendar days from now, excluding today; expired deadlines have zero left. */
  remainingDays: number | null;
  /** The deadline's arithmetic demand, NEVER a recommendation or predicted weight change. */
  requiredKgPerDay: number | null;
  requiredKgPerWeek: number | null;
  /** Reuses the existing plan's guardrails rather than introducing a second speed limit. */
  isTargetTooFast: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Explain the user's target, not a prescribed pace. Shares computePlan's validation,
 * risk screening and DST-safe local calendar helpers. startDate never supplies the
 * denominator: only the current weight and the number of days from now are used.
 * High-risk / recording-only profiles never receive a numeric reduction pace.
 */
export function getTargetPace(
  profile: Profile,
  now: Date | string = new Date(),
): TargetPaceResult {
  const plan = computePlan(profile, now);
  const result: TargetPaceResult = {
    status: "invalid",
    remainingKg: null,
    remainingDays: null,
    requiredKgPerDay: null,
    requiredKgPerWeek: null,
    isTargetTooFast: plan.isTargetTooFast,
    errors: [...plan.errors],
    warnings: [...plan.warnings],
  };
  if (plan.status === "invalid" || plan.daysToTarget === null) return result;

  result.remainingKg = Math.max(0, profile.weightKg - profile.targetWeightKg);
  result.remainingDays = Math.max(0, plan.daysToTarget);

  // Includes minors, age >=65, low current/target BMI, medical flags, higher
  // target weights and cases where the plan cannot offer a reliable budget.
  if (plan.status === "record-only") {
    result.status = "record-only";
    return result;
  }
  if (result.remainingKg === 0) {
    result.status = "maintain";
    // This zero is a known absence of a reduction target, not division by zero.
    result.requiredKgPerDay = 0;
    result.requiredKgPerWeek = 0;
    return result;
  }
  if (plan.daysToTarget <= 0) {
    result.status = plan.daysToTarget === 0 ? "same-day" : "expired";
    return result;
  }

  result.status = "lose";
  result.requiredKgPerDay = result.remainingKg / result.remainingDays;
  result.requiredKgPerWeek = result.requiredKgPerDay * 7;
  return result;
}
