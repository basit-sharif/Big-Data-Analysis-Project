// The bridge from Milestone 1 (one video's analysis) into Milestone 2 (the budget engine).
//
// The video's performance score compares it with a typical video on its channel (1.00 = typical),
// using Milestone 1's formula: views, engagement and AI comment mood. We assume YouTube ads promoting
// this video work that many times as well as YouTube ads usually do, so YouTube's response curve
// (revenue = a × spend^b, from Milestone 2) is scaled by the score. The engine then re-splits the budget.
import type { Curve, Platform } from "./types";

export const SCORE_LIMITS = { min: 0.5, max: 1.5 }; // one video can't make YouTube more than 1.5× better or 2× worse

export function curveMultiplier(score: number | null | undefined) {
  if (score == null || !Number.isFinite(score)) return 1;
  return Math.min(SCORE_LIMITS.max, Math.max(SCORE_LIMITS.min, score));
}

export function videoCurves(curves: Record<Platform, Curve>, score: number | null | undefined): Record<Platform, Curve> {
  const m = curveMultiplier(score);
  return { ...curves, YouTube: { ...curves.YouTube, a: curves.YouTube.a * m } };
}
