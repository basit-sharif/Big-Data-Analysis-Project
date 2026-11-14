"use client";

import Link from "next/link";
import { Card, Grid, StatTile } from "@/components/ui";
import { SegmentedBar } from "@/components/charts/html-charts";
import { PLATFORMS, strategies } from "@/lib/engine";
import { PLATFORM_COLOR, PLATFORM_INK, num, pct, rsCompact } from "@/lib/format";
import type { Curve, KpiRow, M1Summary, Platform, Recommendation } from "@/lib/types";

export function OverviewView({ m1, overall, curves, topVideo, speedup, source }: {
  m1: M1Summary;
  overall: KpiRow;
  curves: Record<Platform, Curve>;
  topVideo: Recommendation;
  speedup: number;
  source: "sample" | "tidb";
}) {
  const { plan, current } = strategies(curves, 1_000_000, 4, 0.05);
  const uplift = (plan.revenue / current.revenue - 1) * 100;
  const order = [...plan.rows].sort((a, b) => b.share - a.share);

  return (
    <div>
      {/* Hero */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div>
          <p className="text-sm font-medium text-accent">Big Data Analytics Project · PakWheels case study</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">From viewer comments to a smarter ad budget</h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-ink-2">
            Milestone 1 read {num(m1.comments_clean)} YouTube comments to find what PakWheels should post next.
            Milestone 2 simulated 10 million ad records to find where its next Rs 1 million should go.
            This site puts both together.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/optimizer" className="rounded-full bg-accent px-4 py-2.5 text-sm font-medium text-on-accent hover:opacity-90">Try the budget optimizer</Link>
            <Link href="/content" className="rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-2">See the YouTube insights</Link>
          </div>
        </div>
        <Card className="p-6">
          <p className="text-sm text-ink-2">Expected revenue gain from re-splitting Rs 1 million</p>
          <p className="mt-2 text-5xl font-semibold tracking-tight text-ink">+{uplift.toFixed(1)}%</p>
          <p className="mt-2 text-sm text-ink-2">
            {rsCompact(plan.revenue)} instead of {rsCompact(current.revenue)} over 4 weeks, from the same budget
          </p>
          <div className="mt-5">
            <SegmentedBar
              parts={plan.rows.map((r) => ({ label: r.platform, value: r.budget, color: PLATFORM_COLOR[r.platform], ink: PLATFORM_INK[r.platform] }))}
              format={(v, s) => `${s.toFixed(0)}% · ${rsCompact(v)}`}
            />
          </div>
        </Card>
      </section>

      <div className="mt-12">
        <Grid>
          <StatTile label="Comments analysed with AI" value={num(m1.comments_clean)} note={`From ${m1.review_videos} car-review videos (${num(m1.subscribers / 1e6, 2)}M subscribers)`} />
          <StatTile label="Ad records processed" value="10M" note="22 months of simulated ads on 5 platforms" />
          <StatTile label="Return on ad spend" value={overall.roas.toFixed(2)} note={`Every Rs 1 of ads brought back Rs ${overall.roas.toFixed(2)}`} />
          <StatTile label="Spark vs Pandas on 10M records" value={`${speedup.toFixed(1)}× faster`} note="Same job, same answer" />
        </Grid>
      </div>

      {/* Milestones */}
      <section className="mt-14">
        <h2 className="text-xl font-semibold tracking-tight text-ink">Three milestones, one story</h2>
        <ol className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              n: "1", title: "YouTube Content Detective", href: "/content",
              body: `An AI model labelled every comment positive, neutral or negative. ${pct(m1.sentiment.negative)} were negative. The engine ranked what to post next.`,
              result: `Post next: ${topVideo.video_idea.replace(" | ", ": ")}`,
            },
            {
              n: "2", title: "Ad Budget Optimizer", href: "/ads",
              body: "10 million ad records, raced through Pandas, MapReduce and Spark, then a diminishing-returns engine to split the budget.",
              result: `Split: ${order.map((r) => `${r.platform} ${r.share.toFixed(0)}%`).join(", ")}`,
            },
            {
              n: "3", title: "This website", href: "/optimizer",
              body: source === "tidb"
                ? "Interactive dashboards for both milestones, reading live from a TiDB Cloud database that holds all 10 million ad records."
                : "Interactive dashboards for both milestones. It is showing built-in sample data because no database is connected.",
              result: "Move the budget slider to re-run the engine live",
            },
          ].map((m) => (
            <li key={m.n}>
              <Link href={m.href} className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_var(--ring)] hover:border-accent">
                <span className="text-xs font-semibold text-accent">Milestone {m.n}</span>
                <span className="mt-1 text-lg font-semibold text-ink">{m.title}</span>
                <span className="mt-2 flex-1 text-sm leading-6 text-ink-2">{m.body}</span>
                <span className="mt-4 rounded-lg bg-surface-2 px-3 py-2 text-xs leading-5 text-ink">{m.result}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {/* How they connect */}
      <section className="mt-14">
        <h2 className="text-xl font-semibold tracking-tight text-ink">How Milestone 1 feeds Milestone 2</h2>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { from: `Best posting day: ${m1.best_day}`, to: "YouTube ads convert best on that day in the simulation, and Spark finds the same day again in 10M records." },
            { from: "Viewer demand for 5 videos", to: "YouTube's share of the budget is split across those videos by how often viewers asked for them." },
            { from: "What viewers complain about", to: "Price, AI voice-overs and fuel average decide what the adverts should say." },
          ].map((x) => (
            <Card key={x.from}>
              <p className="text-xs font-medium text-muted">From Milestone 1</p>
              <p className="mt-1 font-semibold text-ink">{x.from}</p>
              <p aria-hidden className="my-2 text-accent">↓</p>
              <p className="text-sm leading-6 text-ink-2">{x.to}</p>
            </Card>
          ))}
        </div>
      </section>

      <p className="mt-10 text-xs text-muted">
        Platforms shown: {PLATFORMS.join(", ")}. Advertising data is simulated (Milestone 2); YouTube comment data is real (Milestone 1).
      </p>
    </div>
  );
}
