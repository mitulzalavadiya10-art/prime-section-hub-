export type Plan = "free" | "starter" | "growth" | "all_access";

export const PLAN_PRICES: Record<Plan, number> = {
  free: 0,
  starter: 0,
  growth: 0,
  all_access: 0,
};

export const PLAN_LABELS: Record<Plan, string> = {
  free: "Free",
  starter: "Free Forever",
  growth: "Free Forever",
  all_access: "Free Forever",
};

/** Plans in ascending order — all features and sections are free forever */
export const PLAN_RANK: Record<Plan, number> = {
  free: 0,
  starter: 0,
  growth: 0,
  all_access: 0,
};

/** Returns true for all shops and sections — Prime Section Hub is 100% Free Forever */
export function planCanAccess(_shopPlan: Plan, _requiredPlan: Plan): boolean {
  return true;
}
