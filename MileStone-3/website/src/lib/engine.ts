// The Milestone 2 budget engine (Step 3, Cells 13-20), ported to TypeScript so it runs in the browser.
import type { Curve, Platform } from "./types";

export const PLATFORMS: Platform[] = ["Facebook", "Instagram", "Google", "TikTok", "YouTube"];

/** Expected weekly revenue at a weekly spend: revenue = a × spend^b */
export function revenueAt(c: Curve, weeklySpend: number) {
  return c.a * Math.pow(weeklySpend, c.b);
}

/** Extra revenue from the next Rs 1,000 a week (the slope of the curve, "marginal ROAS"). */
export function next1000Earns(c: Curve, weeklySpend: number) {
  return c.b * c.a * Math.pow(weeklySpend, c.b - 1) * 1000;
}

export interface PlanRow {
  platform: Platform;
  budget: number; // Rs over the whole period
  share: number; // %
  revenue: number; // Rs over the whole period
  roas: number;
  next1000: number;
  atLimit: boolean;
}
export interface Plan {
  rows: PlanRow[];
  budget: number;
  revenue: number;
  roas: number;
  unallocated: number;
}

/**
 * Start every platform at the minimum share, then hand out the rest Rs `step` at a time,
 * each piece to the platform where it earns the most, never above the most that platform
 * has ever spent in a week.
 */
export function recommend(
  curves: Record<Platform, Curve>, budget: number, weeks = 4, minShare = 0.05, step = 1000,
): Record<Platform, number> {
  const weekly = budget / weeks;
  const piece = step / weeks;
  const spend = Object.fromEntries(PLATFORMS.map((p) => [p, minShare * weekly])) as Record<Platform, number>;
  const steps = Math.round((weekly - minShare * weekly * PLATFORMS.length) / piece);
  for (let i = 0; i < steps; i++) {
    let best: Platform | null = null;
    let bestGain = -Infinity;
    for (const p of PLATFORMS) {
      const c = curves[p];
      if (spend[p] + piece > c.max_weekly_spend) continue; // at its limit
      const gain = revenueAt(c, spend[p] + piece) - revenueAt(c, spend[p]);
      if (gain > bestGain) {
        bestGain = gain;
        best = p;
      }
    }
    if (!best) break; // every platform is at its limit
    spend[best] += piece;
  }
  return Object.fromEntries(PLATFORMS.map((p) => [p, spend[p] * weeks])) as Record<Platform, number>;
}

/** Round shares to whole percents that still add up to 100 (largest remainder). */
export function roundToWholePercent(plan: Record<Platform, number>): Record<Platform, number> {
  const total = PLATFORMS.reduce((s, p) => s + plan[p], 0);
  const exact = PLATFORMS.map((p) => ({ p, v: (plan[p] / total) * 100 }));
  const whole = exact.map((e) => ({ ...e, w: Math.floor(e.v) }));
  let left = 100 - whole.reduce((s, e) => s + e.w, 0);
  [...whole].sort((x, y) => y.v - y.w - (x.v - x.w)).forEach((e) => {
    if (left > 0) {
      e.w += 1;
      left -= 1;
    }
  });
  return Object.fromEntries(whole.map((e) => [e.p, (e.w / 100) * total])) as Record<Platform, number>;
}

export function describe(curves: Record<Platform, Curve>, plan: Record<Platform, number>, weeks = 4, exact?: Record<Platform, number>): Plan {
  const budget = PLATFORMS.reduce((s, p) => s + plan[p], 0);
  const rows = PLATFORMS.map((p) => {
    const weekly = plan[p] / weeks;
    const revenue = revenueAt(curves[p], weekly) * weeks;
    const limitCheck = (exact ?? plan)[p] / weeks;
    return {
      platform: p,
      budget: plan[p],
      share: budget ? (plan[p] / budget) * 100 : 0,
      revenue,
      roas: plan[p] ? revenue / plan[p] : 0,
      next1000: next1000Earns(curves[p], weekly),
      atLimit: limitCheck >= curves[p].max_weekly_spend - 1000 / weeks,
    };
  });
  const revenue = rows.reduce((s, r) => s + r.revenue, 0);
  return { rows, budget, revenue, roas: budget ? revenue / budget : 0, unallocated: 0 };
}

export function strategies(curves: Record<Platform, Curve>, budget: number, weeks: number, minShare: number) {
  const exact = recommend(curves, budget, weeks, minShare);
  const allocated = PLATFORMS.reduce((s, p) => s + exact[p], 0);
  const engine = roundToWholePercent(exact);
  const current = Object.fromEntries(PLATFORMS.map((p) => [p, curves[p].past_share * allocated])) as Record<Platform, number>;
  const equal = Object.fromEntries(PLATFORMS.map((p) => [p, allocated / PLATFORMS.length])) as Record<Platform, number>;
  const roasSum = PLATFORMS.reduce((s, p) => s + curves[p].average_roas, 0);
  const byRoas = Object.fromEntries(PLATFORMS.map((p) => [p, (curves[p].average_roas / roasSum) * allocated])) as Record<Platform, number>;
  const plan = describe(curves, engine, weeks, exact);
  plan.unallocated = budget - allocated;
  return {
    plan,
    current: describe(curves, current, weeks),
    compare: [
      { name: "Keep the current split", ...describe(curves, current, weeks) },
      { name: "Split equally", ...describe(curves, equal, weeks) },
      { name: "Split by average ROAS", ...describe(curves, byRoas, weeks) },
      { name: "Engine's recommendation", ...plan },
    ],
  };
}

/** Split an amount across items by weight, rounded to Rs 1,000, adding up exactly. */
export function splitByWeight<T>(items: T[], weight: (t: T) => number, amount: number) {
  const total = items.reduce((s, t) => s + weight(t), 0);
  const out = items.map((t) => ({ item: t, amount: Math.round(((weight(t) / total) * amount) / 1000) * 1000 }));
  if (out.length) out[0].amount += amount - out.reduce((s, o) => s + o.amount, 0);
  return out;
}
