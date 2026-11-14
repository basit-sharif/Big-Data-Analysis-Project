"use client";

import {
  Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, LineChart, ReferenceDot, ResponsiveContainer,
  Scatter, Tooltip, XAxis, YAxis,
} from "recharts";
import { Legend } from "@/components/ui";
import { RechartsTip } from "./tooltip";

const AXIS = { stroke: "var(--axis)", tick: { fill: "var(--ink-2)", fontSize: 12 }, tickLine: false } as const;
const GRID = { stroke: "var(--line)", strokeWidth: 1 } as const;

// ---------------------------------------------------------------------------
// Lines (one or more series), with crosshair tooltip and end labels.
// ---------------------------------------------------------------------------
export interface Series {
  key: string;
  label: string;
  color: string;
}

export function Lines<T extends object>({ data, x, series, height = 280, logX = false, logY = false, xFormat, yFormat, valueFormat, xTicks, yTicks, yDomain, endLabels = true }: {
  data: T[];
  x: string;
  series: Series[];
  height?: number;
  logX?: boolean;
  logY?: boolean;
  xFormat?: (v: number | string) => string;
  yFormat?: (v: number) => string;
  valueFormat?: (v: number) => string;
  xTicks?: (number | string)[];
  yTicks?: number[];
  yDomain?: [number, number];
  endLabels?: boolean;
}) {
  const last = data[data.length - 1];
  return (
    <div>
      {series.length > 1 && <div className="mb-3"><Legend items={series} shape="line" /></div>}
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: endLabels ? 96 : 16, bottom: 4, left: 4 }}>
            <CartesianGrid {...GRID} vertical={false} />
            <XAxis dataKey={x} {...AXIS} scale={logX ? "log" : "auto"} type={logX ? "number" : "category"} domain={logX ? ["dataMin", "dataMax"] : undefined} ticks={xTicks} tickFormatter={xFormat} />
            <YAxis {...AXIS} axisLine={false} width={48} scale={logY ? "log" : "auto"} domain={yDomain ?? (logY ? ["auto", "auto"] : [0, "auto"])} ticks={yTicks} tickFormatter={yFormat} allowDataOverflow={false} />
            <Tooltip cursor={{ stroke: "var(--muted)", strokeWidth: 1 }} content={<RechartsTip valueFormat={valueFormat} labelFormat={xFormat} />} />
            {series.map((s) => (
              <Line
                key={s.key}
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                dot={{ r: 4, fill: s.color, stroke: "var(--surface)", strokeWidth: 2 }}
                activeDot={{ r: 6, fill: s.color, stroke: "var(--surface)", strokeWidth: 2 }}
                isAnimationActive={false}
                label={endLabels ? (p: { index?: number; x?: unknown; y?: unknown; value?: unknown }) =>
                  p.index === data.length - 1 && last ? (
                    <text x={Number(p.x) + 10} y={Number(p.y)} dy={4} fontSize={12} fill="var(--ink)">
                      {s.label} {valueFormat ? valueFormat(Number(p.value)) : String(p.value)}
                    </text>
                  ) : <g />
                  : undefined}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Columns (one series), best column highlighted.
// ---------------------------------------------------------------------------
export function Columns<T extends object>({ data, x, y, name, height = 260, format, axisFormat, highlight, color = "var(--s1)", xFormat }: {
  data: T[];
  x: string;
  y: string;
  name: string;
  height?: number;
  format: (v: number) => string;
  axisFormat?: (v: number) => string;
  highlight?: (row: T) => boolean;
  color?: string;
  xFormat?: (v: string) => string;
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 4 }}>
          <CartesianGrid {...GRID} vertical={false} />
          <XAxis dataKey={x} {...AXIS} interval="preserveStartEnd" tickFormatter={xFormat} minTickGap={8} />
          <YAxis {...AXIS} axisLine={false} width={48} tickFormatter={(v) => (axisFormat ?? format)(Number(v))} />
          <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<RechartsTip valueFormat={format} labelFormat={xFormat as (l: string | number) => string} />} />
          <Bar dataKey={y} name={name} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((row, i) => (
              <Cell key={i} fill={highlight ? (highlight(row) ? color : "var(--de)") : color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Response curve: weekly points + fitted curve + the recommended spend.
// ---------------------------------------------------------------------------
export function CurveChart({ points, curve, marker, color, height = 200 }: {
  points: { spend: number; revenue: number }[];
  curve: { spend: number; fit: number }[];
  marker?: { spend: number; revenue: number };
  color: string;
  height?: number;
}) {
  const k = (v: number) => `${Math.round(v / 1000)}k`;
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="spend" type="number" {...AXIS} domain={[0, "dataMax"]} tickFormatter={k} />
          <YAxis dataKey="revenue" type="number" {...AXIS} axisLine={false} width={44} domain={[0, "auto"]} tickFormatter={k} />
          <Tooltip
            cursor={false}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as { spend?: number; revenue?: number; fit?: number } | undefined;
              if (!active || !p || p.spend === undefined) return null;
              return (
                <RechartsTip
                  active
                  label={`Rs ${Math.round(p.spend).toLocaleString()} a week`}
                  payload={[{ name: p.revenue !== undefined ? "revenue that week" : "curve", value: p.revenue ?? p.fit, color }]}
                  valueFormat={(v) => `Rs ${Math.round(v).toLocaleString()}`}
                />
              );
            }}
          />
          <Scatter data={points} dataKey="revenue" fill={color} fillOpacity={0.35} isAnimationActive={false} shape={(p: { cx?: number; cy?: number }) => <circle cx={p.cx} cy={p.cy} r={3} fill={color} fillOpacity={0.4} />} />
          <Line data={curve} dataKey="fit" stroke="var(--ink)" strokeWidth={2} dot={false} isAnimationActive={false} />
          {marker && <ReferenceDot x={marker.spend} y={marker.revenue} r={6} fill={color} stroke="var(--surface)" strokeWidth={2} />}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
