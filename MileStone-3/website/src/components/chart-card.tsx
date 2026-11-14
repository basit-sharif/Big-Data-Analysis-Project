"use client";

import { useState, type ReactNode } from "react";

export interface TableView {
  columns: { key: string; label: string; align?: "left" | "right" }[];
  rows: Record<string, ReactNode>[];
}

/** A card with a title, the chart, and a Chart / Table switch so every value is readable without hovering. */
export function ChartCard({ title, subtitle, table, children, footer, className = "" }: {
  title: string;
  subtitle?: string;
  table?: TableView;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <div className={`flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_var(--ring)] ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-ink">{title}</h3>
          {subtitle && <p className="mt-0.5 text-sm text-ink-2">{subtitle}</p>}
        </div>
        {table && (
          <div role="tablist" aria-label={`${title} view`} className="flex shrink-0 rounded-full border border-line p-0.5 text-xs">
            {(["chart", "table"] as const).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
                className={`rounded-full px-2.5 py-1 capitalize ${view === v ? "bg-surface-2 font-medium text-ink" : "text-ink-2 hover:text-ink"}`}
              >
                {v}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        {view === "chart" || !table ? children : <DataTable table={table} />}
      </div>
      {footer && <div className="mt-4 text-xs leading-5 text-muted">{footer}</div>}
    </div>
  );
}

export function DataTable({ table }: { table: TableView }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-ink-2">
            {table.columns.map((c) => (
              <th key={c.key} className={`whitespace-nowrap py-2 pr-3 font-medium ${c.align === "right" ? "text-right" : ""}`}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular">
          {table.rows.map((r, i) => (
            <tr key={i} className="border-b border-line last:border-0">
              {table.columns.map((c) => (
                <td key={c.key} className={`whitespace-nowrap py-2 pr-3 text-ink ${c.align === "right" ? "text-right" : ""}`}>{r[c.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
