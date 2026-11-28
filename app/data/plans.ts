export type Plan = "free" | "starter" | "growth" | "all_access";

export const PLAN_PRICES: Record<Plan, number> = {
  free: 0,
  starter: 9,
  growth: 18,
  all_access: 100,
};

export const PLAN_LABELS: Record<Plan, string> = {
  free: "Free",
  starter: "Starter",
  growth: "Growth",
  all_access: "All Access",
};

/** Plans in ascending order — used for access checks */
export const PLAN_RANK: Record<Plan, number> = {
  free: 0,
  starter: 1,
  growth: 2,
  all_access: 3,
};

/** Returns true if shopPlan can access a section that requires requiredPlan */
export function planCanAccess(shopPlan: Plan, requiredPlan: Plan): boolean {
  return PLAN_RANK[shopPlan] >= PLAN_RANK[requiredPlan];
}
