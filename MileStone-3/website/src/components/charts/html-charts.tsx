"use client";

import { Legend } from "@/components/ui";
import { useTooltip, type TipRow } from "./tooltip";

// ---------------------------------------------------------------------------
// Horizontal bars: one series, best bar highlighted, value at the bar tip.
// ---------------------------------------------------------------------------
export interface BarItem {
  label: string;
  value: number;
  color?: string;
  tip?: TipRow[];
}

const SPAN = 100; // bars use the whole track; the track itself leaves room for the value label

export function HBars({ data, format, highlight = "max", reference, diverging = false, labelWidth = "8.5rem" }: {
  data: BarItem[];
  format: (v: number) => string;
  highlight?: "max" | "min" | "none" | string;
  reference?: { value: number; label: string };
  diverging?: boolean;
  labelWidth?: string;
}) {
  const { box, show, hide, element } = useTooltip();
  const values = data.map((d) => d.value);
  const maxAbs = Math.max(...values.map(Math.abs), reference?.value ?? 0) || 1;
  const max = diverging ? maxAbs : Math.max(...values, reference?.value ?? 0);
  const winner =
    highlight === "max" ? data[values.indexOf(Math.max(...values))]?.label
    : highlight === "min" ? data[values.indexOf(Math.min(...values))]?.label
    : highlight === "none" ? null : highlight;

  const colorOf = (d: BarItem) =>
    d.color ?? (diverging ? (d.value >= 0 ? "var(--s1)" : "var(--neg)") : d.label === winner ? "var(--s1)" : "var(--de)");

  return (
    <div ref={box} className="relative" onMouseLeave={hide}>
      <ul className="space-y-2.5">
        {data.map((d) => {
          const w = (Math.abs(d.value) / max) * (diverging ? 50 : SPAN);
          const rows = d.tip ?? [{ label: d.label, value: format(d.value), color: colorOf(d) }];
          return (
            <li
              key={d.label}
              tabIndex={0}
              aria-label={`${d.label}: ${format(d.value)}`}
              className="group grid grid-cols-1 items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-accent"
              style={{ gridTemplateColumns: `min(${labelWidth}, 40%) minmax(0, 1fr)` }}
              onMouseMove={(e) => show(e, rows, d.tip ? d.label : undefined)}
              onFocus={(e) => show(e.currentTarget, rows, d.tip ? d.label : undefined)}
              onBlur={hide}
            >
              <span className="truncate text-sm text-ink-2" title={d.label}>{d.label}</span>
              <div className={`relative h-6 ${diverging ? "mx-9" : "mr-16"}`}>
                {diverging && <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-axis" style={{ background: "var(--axis)" }} />}
                {reference && !diverging && (
                  <span aria-hidden className="absolute inset-y-[-4px] w-px" style={{ left: `${(reference.value / max) * SPAN}%`, background: "var(--muted)" }} />
                )}
                <div
                  className="absolute top-1/2 flex h-4 -translate-y-1/2 items-center transition-opacity group-hover:opacity-85"
                  style={
                    diverging
                      ? d.value >= 0
                        ? { left: "50%", width: `${w}%` }
                        : { right: "50%", width: `${w}%`, flexDirection: "row-reverse" }
                      : { left: 0, width: `${w}%` }
                  }
                >
                  <span
                    className="h-full w-full"
                    style={{
                      background: colorOf(d),
                      borderRadius: diverging && d.value < 0 ? "4px 0 0 4px" : "0 4px 4px 0",
                    }}
                  />
                  <span className={`absolute z-10 whitespace-nowrap rounded bg-surface px-1 text-xs font-medium text-ink tabular ${diverging && d.value < 0 ? "right-full mr-0.5" : "left-full ml-0.5"}`}>
                    {format(d.value)}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {reference && !diverging && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
          <span aria-hidden className="inline-block h-3 w-px" style={{ background: "var(--muted)" }} /> {reference.label}
        </p>
      )}
      {element}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tall segmented bar: one whole split into parts (e.g. the budget split).
// ---------------------------------------------------------------------------
export interface Part {
  label: string;
  value: number;
  color: string;
  ink: string;
  tip?: TipRow[];
}

export function SegmentedBar({ parts, format, showLegend = true, labelMin = 7 }: {
  parts: Part[];
  format: (v: number, share: number) => string;
  showLegend?: boolean;
  labelMin?: number;
}) {
  const { box, show, hide, element } = useTooltip();
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div ref={box} className="relative" onMouseLeave={hide}>
      <div className="flex h-7 w-full gap-[2px]" role="img" aria-label={parts.map((p) => `${p.label} ${format(p.value, (p.value / total) * 100)}`).join(", ")}>
        {parts.filter((p) => p.value > 0).map((p) => {
          const share = (p.value / total) * 100;
          const rows = p.tip ?? [{ label: p.label, value: format(p.value, share), color: p.color }];
          return (
            <div
              key={p.label}
              tabIndex={0}
              className="flex items-center overflow-hidden rounded px-2 text-xs font-semibold outline-none transition-[filter] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent"
              style={{ width: `${share}%`, background: p.color, color: p.ink }}
              onMouseMove={(e) => show(e, rows, p.tip ? p.label : undefined)}
              onFocus={(e) => show(e.currentTarget, rows, p.tip ? p.label : undefined)}
              onBlur={hide}
            >
              {share >= labelMin && <span className="whitespace-nowrap tabular">{Math.round(share)}%</span>}
            </div>
          );
        })}
      </div>
      {showLegend && <div className="mt-3"><Legend items={parts.map((p) => ({ label: p.label, color: p.color }))} /></div>}
      {element}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Rows of 100% bars (e.g. sentiment by language).
// ---------------------------------------------------------------------------
export function PercentRows({ rows, keys, labelWidth = "7rem" }: {
  rows: { label: string; note?: string; values: Record<string, number> }[];
  keys: { key: string; label: string; color: string; ink: string }[];
  labelWidth?: string;
}) {
  const { box, show, hide, element } = useTooltip();
  return (
    <div ref={box} className="relative" onMouseLeave={hide}>
      <div className="mb-4"><Legend items={keys.map((k) => ({ label: k.label, color: k.color }))} /></div>
      <ul className="space-y-3">
        {rows.map((r) => {
          const tip = keys.map((k) => ({ label: k.label, value: `${r.values[k.key].toFixed(1)}%`, color: k.color }));
          return (
            <li
              key={r.label}
              tabIndex={0}
              className="grid grid-cols-1 items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-accent"
              style={{ gridTemplateColumns: `min(${labelWidth}, 40%) minmax(0, 1fr)` }}
              onMouseMove={(e) => show(e, tip, r.label)}
              onFocus={(e) => show(e.currentTarget, tip, r.label)}
              onBlur={hide}
            >
              <span className="text-sm text-ink-2">
                {r.label}
                {r.note && <span className="block text-xs text-muted">{r.note}</span>}
              </span>
              <div className="flex h-7 gap-[2px]">
                {keys.map((k) => (
                  <div key={k.key} className="flex items-center rounded px-2 text-xs font-semibold" style={{ width: `${r.values[k.key]}%`, background: k.color, color: k.ink }}>
                    {r.values[k.key] >= 9 && <span className="tabular">{Math.round(r.values[k.key])}%</span>}
                  </div>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      {element}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Heatmap (sequential blue): rows x columns, value printed in each cell.
// ---------------------------------------------------------------------------
const RAMP = ["var(--q1)", "var(--q2)", "var(--q3)", "var(--q4)", "var(--q5)", "var(--q6)", "var(--q7)"];

export function Heatmap({ rows, cols, value, format, rowLabel = "" }: {
  rows: string[];
  cols: string[];
  value: (row: string, col: string) => number;
  format: (v: number) => string;
  rowLabel?: string;
}) {
  const { box, show, hide, element } = useTooltip();
  const all = rows.flatMap((r) => cols.map((c) => value(r, c)));
  const lo = Math.min(...all), hi = Math.max(...all);
  const step = (v: number) => Math.min(RAMP.length - 1, Math.floor(((v - lo) / (hi - lo || 1)) * RAMP.length));
  return (
    <div ref={box} className="relative overflow-x-auto" onMouseLeave={hide}>
      <table className="w-full min-w-[480px] border-separate border-spacing-[2px] text-sm">
        <thead>
          <tr>
            <th className="pb-1 text-left text-xs font-medium text-ink-2">{rowLabel}</th>
            {cols.map((c) => <th key={c} className="pb-1 text-center text-xs font-medium text-ink-2">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th className="pr-3 text-left text-sm font-normal whitespace-nowrap text-ink-2">{r}</th>
              {cols.map((c) => {
                const v = value(r, c);
                const s = step(v);
                const tip = [{ label: `${r} on ${c}`, value: format(v) }];
                return (
                  <td
                    key={c}
                    tabIndex={0}
                    className="h-10 rounded text-center text-xs font-semibold tabular outline-none transition-[filter] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent"
                    style={{ background: RAMP[s], color: s >= 3 ? "#ffffff" : "#0b0b0b" }}
                    onMouseMove={(e) => show(e, tip)}
                    onFocus={(e) => show(e.currentTarget, tip)}
                    onBlur={hide}
                  >
                    {format(v)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex items-center gap-2 text-xs text-muted">
        <span className="tabular">{format(lo)}</span>
        <span className="flex h-2 w-32 overflow-hidden rounded-full">{RAMP.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span>
        <span className="tabular">{format(hi)}</span>
      </div>
      {element}
    </div>
  );
}
