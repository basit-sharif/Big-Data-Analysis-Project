"use client";

import { useMemo, useState } from "react";
import { ChartCard, DataTable } from "@/components/chart-card";
import { HBars, SegmentedBar } from "@/components/charts/html-charts";
import { CurveChart } from "@/components/charts/recharts";
import { Card, PageHeader, Section, Swatch } from "@/components/ui";
import { PLATFORMS, revenueAt, splitByWeight, strategies } from "@/lib/engine";
import { PLATFORM_COLOR, PLATFORM_INK, rs, rsCompact } from "@/lib/format";
import type { CampaignPlatformRow, Curve, EngineSettings, Platform, Recommendation, WeekRow } from "@/lib/types";

const BUDGETS = { min: 250_000, max: 3_000_000, step: 50_000 };

export function OptimizerView({ curves, weekly, settings, grid, recs, youtubeBestDay, trueSlopes }: {
  curves: Record<Platform, Curve>;
  weekly: WeekRow[];
  settings: EngineSettings;
  grid: CampaignPlatformRow[];
  recs: Recommendation[];
  youtubeBestDay: string;
  trueSlopes: Record<Platform, number>;
}) {
  const [budget, setBudget] = useState(settings.budget);
  const [weeks, setWeeks] = useState(settings.weeks);
  const [minShare, setMinShare] = useState(settings.min_share);

  const result = useMemo(() => strategies(curves, budget, weeks, minShare), [curves, budget, weeks, minShare]);
  const { plan, current, compare } = result;
  const uplift = plan.revenue - current.revenue;
  const upliftPct = (plan.revenue / current.revenue - 1) * 100;
  const order = [...plan.rows].sort((a, b) => b.share - a.share);
  const bestCampaign = (p: Platform) => [...grid.filter((g) => g.platform === p)].sort((a, b) => b.roas - a.roas)[0];
  const youtube = plan.rows.find((r) => r.platform === "YouTube")!;

  const demand = recs.map((r) => {
    const m = r.why.match(/(\d+) viewer requests \((\d+) likes\)/);
    return { video: r.video_idea.replace(" | ", ": "), requests: m ? +m[1] : 0, likes: m ? +m[2] : 0, demand: m ? +m[1] + +m[2] / 10 : 0 };
  });
  const youtubeSplit = splitByWeight(demand, (d) => d.demand, youtube.budget);
  const changed = budget !== settings.budget || weeks !== settings.weeks || minShare !== settings.min_share;

  return (
    <div>
      <PageHeader eyebrow="Milestone 2 · Recommendation engine" title="Where should the next budget go?">
        Each platform has a response curve measured from 95 weeks of history. The engine gives every platform the minimum share, then
        hands out the rest Rs 1,000 at a time to whichever platform earns the most from it right now. It never pushes a platform beyond the
        most it has ever spent in a week. Change the budget and watch the split move.
      </PageHeader>

      {/* Controls: one row above everything they change */}
      <div className="z-20 -mx-4 mb-8 md:sticky md:top-[57px] border-y border-line bg-page/90 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end">
          <label className="flex-1">
            <span className="flex items-baseline justify-between text-sm text-ink-2">
              Budget <span className="text-lg font-semibold text-ink">{rs(budget)}</span>
            </span>
            <input type="range" className="mt-2 w-full" min={BUDGETS.min} max={BUDGETS.max} step={BUDGETS.step} value={budget} onChange={(e) => setBudget(+e.target.value)} aria-label="Budget in rupees" />
            <span className="flex justify-between text-xs text-muted"><span>{rsCompact(BUDGETS.min)}</span><span>{rsCompact(BUDGETS.max)}</span></span>
          </label>
          <label className="text-sm text-ink-2">
            Spread over
            <select className="mt-1 block rounded-lg border border-line bg-surface px-3 py-2 text-ink" value={weeks} onChange={(e) => setWeeks(+e.target.value)}>
              {[2, 4, 8].map((w) => <option key={w} value={w}>{w} weeks</option>)}
            </select>
          </label>
          <label className="text-sm text-ink-2">
            Minimum per platform
            <select className="mt-1 block rounded-lg border border-line bg-surface px-3 py-2 text-ink" value={minShare} onChange={(e) => setMinShare(+e.target.value)}>
              {[0, 0.05, 0.1].map((m) => <option key={m} value={m}>{(m * 100).toFixed(0)}%</option>)}
            </select>
          </label>
          <button
            onClick={() => { setBudget(settings.budget); setWeeks(settings.weeks); setMinShare(settings.min_share); }}
            disabled={!changed}
            className="rounded-full border border-line px-3 py-2 text-sm text-ink-2 enabled:hover:text-ink disabled:opacity-40"
          >
            Reset
          </button>
        </div>
      </div>

      {plan.unallocated > 1 && (
        <div role="alert" className="mb-6 rounded-2xl border border-line bg-surface p-4 text-sm text-ink">
          <span aria-hidden className="mr-2 text-bad">▲</span>
          {rs(plan.unallocated)} is left over: every platform is at the most it has ever spent in a week. Test bigger budgets in small steps first.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.6fr]">
        <Card className="p-6">
          <p className="text-sm text-ink-2">Expected revenue over {weeks} weeks</p>
          <p className="mt-2 text-5xl font-semibold tracking-tight text-ink">{rsCompact(plan.revenue)}</p>
          <p className={`mt-2 text-sm font-medium ${uplift >= 0 ? "text-good" : "text-bad"}`}>
            <span aria-hidden>{uplift >= 0 ? "▲ " : "▼ "}</span>
            {upliftPct >= 0 ? "+" : ""}{upliftPct.toFixed(1)}% ({rsCompact(Math.abs(uplift))}) vs keeping the current split
          </p>
          <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-ink-2">Expected ROAS</dt><dd className="mt-0.5 text-lg font-semibold text-ink">{plan.roas.toFixed(2)}</dd></div>
            <div><dt className="text-ink-2">Current split ROAS</dt><dd className="mt-0.5 text-lg font-semibold text-ink">{current.roas.toFixed(2)}</dd></div>
          </dl>
        </Card>
        <ChartCard title="Recommended split" subtitle="Compared with how the budget was split before">
          <p className="mb-2 text-xs font-medium text-ink-2">Recommended</p>
          <SegmentedBar
            parts={plan.rows.map((r) => ({ label: r.platform, value: r.budget, color: PLATFORM_COLOR[r.platform], ink: PLATFORM_INK[r.platform], tip: [{ label: "share", value: `${r.share.toFixed(0)}%` }, { label: "budget", value: rs(r.budget) }, { label: "expected revenue", value: rsCompact(r.revenue) }] }))}
            format={(v, s) => `${s.toFixed(0)}% · ${rs(v)}`}
            showLegend={false}
          />
          <p className="mb-2 mt-5 text-xs font-medium text-ink-2">Current split</p>
          <SegmentedBar
            parts={current.rows.map((c) => ({ label: c.platform, value: c.budget, color: PLATFORM_COLOR[c.platform], ink: PLATFORM_INK[c.platform] }))}
            format={(v, s) => `${s.toFixed(0)}% · ${rs(v)}`}
          />
        </ChartCard>
      </div>

      <div className="mt-4">
        <Card>
          <DataTable
            table={{
              columns: [
                { key: "p", label: "Platform" }, { key: "now", label: "Now", align: "right" }, { key: "share", label: "Next", align: "right" },
                { key: "budget", label: "Budget", align: "right" }, { key: "rev", label: "Expected revenue", align: "right" },
                { key: "roas", label: "ROAS", align: "right" }, { key: "next", label: "Next Rs 1,000 earns", align: "right" }, { key: "run", label: "Run this campaign" },
              ],
              rows: order.map((r) => {
                const c = bestCampaign(r.platform);
                return {
                  p: <span className="flex items-center gap-2"><Swatch color={PLATFORM_COLOR[r.platform]} />{r.platform}</span>,
                  now: `${(curves[r.platform].past_share * 100).toFixed(0)}%`,
                  share: <span className="font-semibold">{r.share.toFixed(0)}%{r.atLimit ? " *" : ""}</span>,
                  budget: rs(r.budget), rev: rsCompact(r.revenue), roas: r.roas.toFixed(2), next: rs(r.next1000),
                  run: c ? `${c.campaign} (${c.roas.toFixed(2)})` : "",
                };
              }),
            }}
          />
          <p className="mt-3 text-xs leading-5 text-muted">
            * at the most this platform has ever spent in a week, so the curve is not trusted beyond it. “Next Rs 1,000 earns” is the slope of the curve. The engine keeps going until it is about equal everywhere.
          </p>
        </Card>
      </div>

      <Section title="Is it better than the simple options?" intro="Expected revenue from the same budget under four ways of splitting it.">
        <ChartCard
          title="Expected revenue by strategy"
          table={{ columns: [{ key: "n", label: "Strategy" }, { key: "r", label: "Expected revenue", align: "right" }, { key: "o", label: "ROAS", align: "right" }], rows: compare.map((c) => ({ n: c.name, r: rs(c.revenue), o: c.roas.toFixed(2) })) }}
        >
          <HBars data={compare.map((c) => ({ label: c.name, value: c.revenue }))} format={(v) => rsCompact(v)} highlight="Engine's recommendation" labelWidth="11rem" />
        </ChartCard>
      </Section>

      <Section title="Diminishing returns on each platform" intro="Each dot is one past week. The line is the fitted curve, revenue = a × spend^b, and the large dot is the recommended weekly spend. A smaller b means the curve bends sooner.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PLATFORMS.map((p) => {
            const c = curves[p];
            const pts = weekly.filter((w) => w.platform === p).map((w) => ({ spend: w.spend, revenue: w.revenue }));
            const xs = Array.from({ length: 40 }, (_, i) => (c.max_weekly_spend * (i + 1)) / 40);
            const weeklyNow = (plan.rows.find((r) => r.platform === p)!.budget) / weeks;
            return (
              <ChartCard key={p} title={p} subtitle={`b = ${c.b.toFixed(2)} (true value ${trueSlopes[p].toFixed(2)})`}>
                <CurveChart points={pts} curve={xs.map((x) => ({ spend: x, fit: revenueAt(c, x) }))} marker={{ spend: weeklyNow, revenue: revenueAt(c, weeklyNow) }} color={PLATFORM_COLOR[p]} />
              </ChartCard>
            );
          })}
          <Card>
            <p className="text-sm font-semibold text-ink">Reading the curves</p>
            <p className="mt-2 text-sm leading-6 text-ink-2">
              Google has the best average ROAS, but its curve bends fastest (searches for car services are limited), so it does not get everything. TikTok’s next rupee earns the least, so it stays at the minimum.
            </p>
            <p className="mt-3 text-xs leading-5 text-muted">Because the data is simulated, we know each true b. The measured values come out within about 0.07 of them.</p>
          </Card>
        </div>
      </Section>

      <Section title="YouTube’s share, split across Milestone 1’s videos" intro={`YouTube's ${rs(youtube.budget)} promotes the five videos Milestone 1 recommended, in proportion to real viewer demand from the comments. Schedule it heaviest on ${youtubeBestDay}s.`}>
        <ChartCard
          title="Budget per video"
          subtitle="Demand = requests + likes ÷ 10 (Milestone 1)"
          table={{
            columns: [{ key: "v", label: "Video" }, { key: "r", label: "Requests", align: "right" }, { key: "l", label: "Likes", align: "right" }, { key: "d", label: "Demand", align: "right" }, { key: "b", label: "Budget", align: "right" }],
            rows: youtubeSplit.map((s) => ({ v: s.item.video, r: s.item.requests, l: s.item.likes, d: s.item.demand.toFixed(1), b: rs(s.amount) })),
          }}
        >
          <HBars
            data={youtubeSplit.map((s) => ({ label: s.item.video, value: s.amount, color: "var(--s5)", tip: [{ label: "budget", value: rs(s.amount) }, { label: "demand", value: s.item.demand.toFixed(1) }, { label: "requests", value: String(s.item.requests) }] }))}
            format={(v) => rsCompact(v)}
            labelWidth="15.5rem"
          />
        </ChartCard>
      </Section>
    </div>
  );
}
