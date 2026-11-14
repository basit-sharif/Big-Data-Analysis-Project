"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";

export interface TipRow {
  label: string;
  value: string;
  color?: string;
}

/** A small hover/focus tooltip that follows the pointer inside a relatively-positioned box. */
export function useTooltip() {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; w: number; title?: string; rows: TipRow[] } | null>(null);

  const show = useCallback((e: { clientX: number; clientY: number } | HTMLElement, rows: TipRow[], title?: string) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    let x: number, y: number;
    if (e instanceof HTMLElement) {
      const r = e.getBoundingClientRect();
      x = r.left + r.width / 2 - rect.left;
      y = r.top - rect.top;
    } else {
      x = e.clientX - rect.left;
      y = e.clientY - rect.top;
    }
    setTip({ x, y, w: rect.width, rows, title });
  }, []);
  const hide = useCallback(() => setTip(null), []);

  const element: ReactNode = tip ? (
    <div
      role="status"
      className="pointer-events-none absolute z-20 min-w-36 -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg"
      style={{ left: Math.max(70, Math.min(tip.x, tip.w - 70)), top: tip.y }}
    >
      {tip.title && <div className="mb-1 text-ink-2">{tip.title}</div>}
      {tip.rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2 py-0.5">
          {r.color && <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: r.color }} />}
          <span className="font-semibold text-ink tabular">{r.value}</span>
          <span className="text-ink-2">{r.label}</span>
        </div>
      ))}
    </div>
  ) : null;

  return { box, show, hide, element };
}

/** Recharts tooltip content in the same style: value first, label second, line keys. */
export function RechartsTip({ active, payload, label, valueFormat, labelFormat }: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string; stroke?: string; fill?: string; dataKey?: string }[];
  label?: string | number;
  valueFormat?: (v: number, key?: string) => string;
  labelFormat?: (l: string | number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-36 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg">
      {label !== undefined && <div className="mb-1 text-ink-2">{labelFormat ? labelFormat(label) : label}</div>}
      {payload.map((p) => (
        <div key={String(p.dataKey ?? p.name)} className="flex items-center gap-2 py-0.5">
          <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: p.stroke ?? p.color ?? p.fill }} />
          <span className="font-semibold text-ink tabular">{valueFormat ? valueFormat(Number(p.value), String(p.dataKey)) : p.value}</span>
          <span className="text-ink-2">{p.name}</span>
        </div>
      ))}
    </div>
  );
}
