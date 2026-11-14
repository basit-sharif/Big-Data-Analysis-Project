import type { Platform } from "./types";

export const rs = (v: number, digits = 0) =>
  `Rs ${v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

/** Rs 21.8M, Rs 230k */
export function rsCompact(v: number) {
  if (Math.abs(v) >= 1e6) return `Rs ${(v / 1e6).toFixed(v >= 1e7 ? 1 : 2).replace(/\.?0+$/, "")}M`;
  if (Math.abs(v) >= 1e3) return `Rs ${Math.round(v / 1e3)}k`;
  return `Rs ${Math.round(v)}`;
}

export const num = (v: number, digits = 0) =>
  v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function compact(v: number) {
  if (Math.abs(v) >= 1e6) return `${+(v / 1e6).toFixed(1)}M`;
  if (Math.abs(v) >= 1e3) return `${+(v / 1e3).toFixed(1)}k`;
  return `${v}`;
}

export const pct = (v: number, digits = 1) => `${v.toFixed(digits)}%`;

export function seconds(v: number) {
  return v < 0.1 ? `${v.toFixed(3)} s` : v < 10 ? `${v.toFixed(2)} s` : `${v.toFixed(1)} s`;
}

/** Fixed colour per platform (validated categorical order: slots 1-5). */
export const PLATFORM_COLOR: Record<Platform, string> = {
  Facebook: "var(--s1)",
  Instagram: "var(--s2)",
  Google: "var(--s3)",
  TikTok: "var(--s4)",
  YouTube: "var(--s5)",
};
/** Text colour that is readable inside each platform's fill. */
export const PLATFORM_INK: Record<Platform, string> = {
  Facebook: "#ffffff",
  Instagram: "#ffffff",
  Google: "#ffffff",
  TikTok: "#0b0b0b",
  YouTube: "#ffffff",
};

export const ENGINE_COLOR = { pandas: "var(--s1)", mapreduce: "var(--s2)", spark: "var(--s3)" } as const;
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
