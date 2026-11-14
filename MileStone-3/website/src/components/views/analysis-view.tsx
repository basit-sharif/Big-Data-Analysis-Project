"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ChartCard } from "@/components/chart-card";
import { DeleteButton } from "@/components/delete-button";
import { RETENTION_DAYS } from "@/lib/retention";
import { HBars, PercentRows, SegmentedBar } from "@/components/charts/html-charts";
import { Card, Grid, Section, StatTile } from "@/components/ui";
import { strategies } from "@/lib/engine";
import { PLATFORM_COLOR, PLATFORM_INK, num, pct, rs, rsCompact } from "@/lib/format";
import { SCORE_LIMITS, curveMultiplier, videoCurves } from "@/lib/promotion";
import type { AnalysedComment, AnalysisResult, SavedAnalysis } from "@/lib/analysis-types";
import type { Curve, EngineSettings, Platform } from "@/lib/types";

const SENTIMENT = [
  { key: "positive", label: "Positive", color: "var(--s1)", ink: "#ffffff" },
  { key: "neutral", label: "Neutral", color: "var(--mid)", ink: "var(--ink)" },
  { key: "negative", label: "Negative", color: "var(--neg)", ink: "#ffffff" },
] as const;
const SENT_COLOR = { positive: "var(--s1)", neutral: "var(--mid)", negative: "var(--neg)" };

export interface Targeting {
  campaign: string;
  campaignRoas: number;
  age: string;
  cities: string[];
  device: string;
  bestDay: string;
}

export function AnalysisView({ analysis, comments, curves, settings, targeting }: {
  analysis: SavedAnalysis & { result: AnalysisResult };
  comments: AnalysedComment[];
  curves: Record<Platform, Curve>;
  settings: EngineSettings;
  targeting: Targeting;
}) {
  const r = analysis.result;
  const v = r.video;
  const score = r.score?.score ?? null;
  const urduShare = r.by_language.filter((l) => l.language !== "English").reduce((s, l) => s + l.comments, 0) / Math.max(1, r.counts.clean) * 100;
  const topics = r.topics.filter((t) => t.comments > 0);

  return (
    <div>
      {/* Video header */}
      <div className="flex flex-col gap-5 md:flex-row md:items-start">
        {v.thumbnail && (
          <a href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noopener noreferrer" className="shrink-0">
            <Image src={v.thumbnail} alt="" width={320} height={180} className="w-full rounded-2xl border border-line object-cover md:w-80" unoptimized />
          </a>
        )}
        <div className="min-w-0">
          <p className="text-sm font-medium text-accent">Video analysis · Milestone 1 → Milestone 2</p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{v.title}</h1>
          <p className="mt-2 text-sm text-ink-2">
            {v.channel} · {num(v.views)} views · {num(v.likes)} likes · {num(v.comment_count)} comments · posted {v.age_days} days ago
          </p>
          <p className="mt-1 text-xs text-muted">
            Analysed {analysis.created_at} · {num(r.counts.clean)} of {num(r.counts.fetched)} comments kept after cleaning ·
            took {(r.timings.collect_s + r.timings.clean_s + r.timings.sentiment_s + r.timings.insights_s).toFixed(1)} s ·{" "}
            <a className="underline" href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noopener noreferrer">open on YouTube</a>
          </p>
        </div>
      </div>

      <div className="mt-8">
        <Grid>
          <StatTile label="Comments analysed" value={num(r.counts.clean)} note={`${r.format} · ${r.counts.fetched - r.counts.clean} removed as spam or duplicates`} />
          <StatTile label="Negative comments" value={pct(r.sentiment.negative)} note={`${pct(r.sentiment.positive)} positive, ${pct(r.sentiment.neutral)} neutral`} />
          <StatTile label="Comment mood" value={`${r.mood > 0 ? "+" : ""}${r.mood.toFixed(1)}`} note={`% positive − % negative. A typical PakWheels review: ${r.typical?.mood ?? -6.6}`} />
          <StatTile
            label="Performance score"
            value={score != null ? score.toFixed(2) : "n/a"}
            note={score != null ? `1.00 = a typical video on this channel (median of ${r.typical?.videos_used} full-length videos)` : "Not enough older full-length videos on this channel to compare with"}
          />
        </Grid>
        {v.age_days < 7 && (
          <p className="mt-3 text-xs text-muted">This video is under a week old and is still collecting views, so its score will rise.</p>
        )}
      </div>

      <Section title="How viewers feel" intro="Milestone 1 Steps 2–3: comments cleaned, language tagged, and labelled by the XLM-RoBERTa AI model.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.4fr]">
          <ChartCard title="All comments" subtitle={`${num(r.counts.clean)} comments`}
            table={{ columns: [{ key: "s", label: "Sentiment" }, { key: "v", label: "Share", align: "right" }, { key: "l", label: "Avg likes", align: "right" }],
              rows: SENTIMENT.map((s) => ({ s: s.label, v: pct(r.sentiment[s.key]), l: r.avg_likes[s.key].toFixed(2) })) }}>
            <SegmentedBar parts={SENTIMENT.map((s) => ({ label: s.label, value: r.sentiment[s.key], color: s.color, ink: s.ink }))} format={(x) => pct(x)} />
            <p className="mt-5 text-sm leading-6 text-ink-2">
              Average likes: positive {r.avg_likes.positive.toFixed(1)}, neutral {r.avg_likes.neutral.toFixed(1)}, negative {r.avg_likes.negative.toFixed(1)}.
            </p>
          </ChartCard>
          <ChartCard title="By language"
            table={{ columns: [{ key: "l", label: "Language" }, { key: "n", label: "Comments", align: "right" }, { key: "p", label: "Positive", align: "right" }, { key: "g", label: "Negative", align: "right" }],
              rows: r.by_language.map((l) => ({ l: l.language, n: l.comments, p: pct(l.positive), g: pct(l.negative) })) }}>
            <PercentRows rows={r.by_language.map((l) => ({ label: l.language, note: `${l.comments} comments`, values: { positive: l.positive, neutral: l.neutral, negative: l.negative } }))} keys={[...SENTIMENT]} />
          </ChartCard>
        </div>
      </Section>

      <Section title="What viewers talk about, and ask for" intro="Milestone 1 Step 4: keyword topics combined with the AI labels, and request comments (“please review…”) matched to car names.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartCard title="Mood by topic" subtitle={r.concerns.length ? `Concerns: ${r.concerns.join(", ")}` : "No topic is more negative than the comments overall"}
            table={{ columns: [{ key: "t", label: "Topic" }, { key: "c", label: "Comments", align: "right" }, { key: "n", label: "Negative", align: "right" }, { key: "m", label: "Mood", align: "right" }],
              rows: topics.map((t) => ({ t: t.topic, c: t.comments, n: pct(t.negative), m: t.mood.toFixed(0) })) }}>
            {topics.length ? (
              <HBars data={[...topics].sort((a, b) => a.mood - b.mood).map((t) => ({ label: t.topic, value: t.mood,
                tip: [{ label: "mood", value: t.mood.toFixed(0) }, { label: "comments", value: String(t.comments) }, { label: "negative", value: pct(t.negative) }] }))}
                format={(x) => (x > 0 ? `+${x.toFixed(0)}` : x.toFixed(0))} diverging labelWidth="10rem" />
            ) : <p className="text-sm text-ink-2">No comments mention the tracked topics.</p>}
          </ChartCard>
          <ChartCard title="What viewers ask for" subtitle={`${r.requests.comments} request comments`}>
            {r.requests.cars.length ? (
              <HBars data={r.requests.cars.map((c) => ({ label: c.car, value: c.demand,
                tip: [{ label: "demand", value: c.demand.toFixed(1) }, { label: "requests", value: String(c.requests) }, { label: "asked for", value: c.asked_for || "any video" }] }))}
                format={(x) => x.toFixed(1)} labelWidth="9.5rem" />
            ) : (
              <p className="text-sm leading-6 text-ink-2">No car requests found in these comments. Requests are short comments with words like “please review” or “compare” plus a car name.</p>
            )}
            {r.requests.cars[0] && <p className="mt-4 rounded-lg bg-surface-2 px-3 py-2 text-xs leading-5 text-ink-2">Viewer: “{r.requests.cars[0].example}”</p>}
          </ChartCard>
        </div>
      </Section>

      {r.score && (
        <Section title="How this video compares" intro="Milestone 1's performance score: the average of three ratios against a typical full-length video on the same channel. 1.00 = typical.">
          <ChartCard title={`Performance score ${r.score.score.toFixed(2)}`}
            table={{ columns: [{ key: "m", label: "Measure" }, { key: "t", label: "This video", align: "right" }, { key: "c", label: "Typical", align: "right" }, { key: "r", label: "Ratio", align: "right" }],
              rows: [
                { m: "Views", t: num(v.views), c: num(r.typical!.views), r: r.score.views.toFixed(2) },
                { m: "Engagement rate", t: pct(r.engagement_rate, 2), c: pct(r.typical!.engagement_rate, 2), r: r.score.engagement.toFixed(2) },
                { m: "Comment mood", t: r.mood.toFixed(1), c: String(r.typical!.mood), r: r.score.mood.toFixed(2) },
              ] }}>
            <HBars data={[
              { label: "Views", value: r.score.views, tip: [{ label: "this video", value: num(v.views) }, { label: "typical", value: num(r.typical!.views) }] },
              { label: "Engagement", value: r.score.engagement, tip: [{ label: "this video", value: pct(r.engagement_rate, 2) }, { label: "typical", value: pct(r.typical!.engagement_rate, 2) }] },
              { label: "Comment mood", value: r.score.mood, tip: [{ label: "this video", value: r.mood.toFixed(1) }, { label: "typical", value: String(r.typical!.mood) }] },
              { label: "Score (average)", value: r.score.score },
            ]} format={(x) => `${x.toFixed(2)}×`} highlight="Score (average)" reference={{ value: 1, label: "1.00 = a typical video on this channel" }} labelWidth="8rem" />
          </ChartCard>
        </Section>
      )}

      <PromotionPlan r={r} score={score} curves={curves} settings={settings} targeting={targeting} urduShare={urduShare} />

      <Section title="Every comment" intro="All analysed comments with their AI label, most-liked first. Stored in TiDB with this analysis.">
        <CommentsTable comments={comments} />
      </Section>

      <div className="mt-10 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm"><Link href="/" className="text-accent hover:underline">← Analyse another video</Link> · <Link href="/history" className="text-accent hover:underline">Your history</Link></p>
        <div className="flex items-center gap-3 text-xs text-muted">
          <span>Deleted automatically after {RETENTION_DAYS} days.</span>
          <DeleteButton id={analysis.id} label="Delete this analysis" redirectTo="/history" confirmText="Delete this analysis and all its stored comments? This cannot be undone." />
        </div>
      </div>
    </div>
  );
}

function PromotionPlan({ r, score, curves, settings, targeting, urduShare }: {
  r: AnalysisResult; score: number | null; curves: Record<Platform, Curve>; settings: EngineSettings; targeting: Targeting; urduShare: number;
}) {
  const [budget, setBudget] = useState(settings.budget);
  const m = curveMultiplier(score);
  const { withVideo, average } = useMemo(() => ({
    withVideo: strategies(videoCurves(curves, score), budget, settings.weeks, settings.min_share).plan,
    average: strategies(curves, budget, settings.weeks, settings.min_share).plan,
  }), [curves, score, budget, settings]);
  const yt = withVideo.rows.find((x) => x.platform === "YouTube")!;
  const ytAvg = average.rows.find((x) => x.platform === "YouTube")!;
  const advice = r.topics.filter((t) => r.concerns.includes(t.topic)).slice(0, 3).map((t) => t.advice);
  const limited = score != null && (score < SCORE_LIMITS.min || score > SCORE_LIMITS.max);

  return (
    <Section title="Promotion plan (Milestone 2)" intro={`The video's score sets how well YouTube ads promoting it should work (${m.toFixed(2)}× an average YouTube ad${limited ? `, limited to ${SCORE_LIMITS.min}–${SCORE_LIMITS.max}×` : ""}). The Milestone 2 engine then re-splits the budget across all five platforms.`}>
      <div className="mb-4 rounded-2xl border border-line bg-surface p-4">
        <label className="block">
          <span className="flex items-baseline justify-between text-sm text-ink-2">Budget over {settings.weeks} weeks <span className="text-lg font-semibold text-ink">{rs(budget)}</span></span>
          <input type="range" className="mt-2 w-full" min={250_000} max={3_000_000} step={50_000} value={budget} onChange={(e) => setBudget(+e.target.value)} aria-label="Budget in rupees" />
        </label>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.5fr]">
        <Card className="p-6">
          <p className="text-sm text-ink-2">Spend promoting this video on YouTube</p>
          <p className="mt-2 text-5xl font-semibold tracking-tight text-ink">{rsCompact(yt.budget)}</p>
          <p className="mt-2 text-sm text-ink-2">
            {yt.share.toFixed(0)}% of the budget, vs {ytAvg.share.toFixed(0)}% for an average video
            <span className={`ml-1 font-medium ${yt.budget >= ytAvg.budget ? "text-good" : "text-bad"}`}>
              ({yt.budget >= ytAvg.budget ? "+" : "−"}{rsCompact(Math.abs(yt.budget - ytAvg.budget))})
            </span>
          </p>
          <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-ink-2">Expected revenue (all platforms)</dt><dd className="mt-0.5 text-lg font-semibold text-ink">{rsCompact(withVideo.revenue)}</dd></div>
            <div><dt className="text-ink-2">Expected ROAS</dt><dd className="mt-0.5 text-lg font-semibold text-ink">{withVideo.roas.toFixed(2)}</dd></div>
          </dl>
        </Card>
        <ChartCard title="Budget split with this video" subtitle="Compared with promoting an average video">
          <p className="mb-2 text-xs font-medium text-ink-2">With this video</p>
          <SegmentedBar showLegend={false} format={(x, s) => `${s.toFixed(0)}% · ${rs(x)}`}
            parts={withVideo.rows.map((x) => ({ label: x.platform, value: x.budget, color: PLATFORM_COLOR[x.platform], ink: PLATFORM_INK[x.platform] }))} />
          <p className="mb-2 mt-5 text-xs font-medium text-ink-2">Average video</p>
          <SegmentedBar format={(x, s) => `${s.toFixed(0)}% · ${rs(x)}`}
            parts={average.rows.map((a) => ({ label: a.platform, value: a.budget, color: PLATFORM_COLOR[a.platform], ink: PLATFORM_INK[a.platform] }))} />
        </ChartCard>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[
          { t: "Run this campaign", b: `${targeting.campaign}`, n: `Best campaign on YouTube in Milestone 2 (ROAS ${targeting.campaignRoas.toFixed(2)})` },
          { t: "Target", b: [targeting.age, targeting.cities.join(" & "), targeting.device].filter(Boolean).join(", "), n: "YouTube's best-returning age group, cities and device in Milestone 2" },
          { t: "When", b: `${targeting.bestDay}s`, n: "YouTube converts best on this day (Milestone 1's best posting day, confirmed in 10M records)" },
          { t: "Ad language", b: urduShare >= 30 ? "Roman Urdu" : "English", n: `${urduShare.toFixed(0)}% of this video's comments are in Urdu or Roman Urdu` },
        ].map((c) => (
          <Card key={c.t}>
            <p className="text-xs font-medium text-muted">{c.t}</p>
            <p className="mt-1 font-semibold text-ink">{c.b}</p>
            <p className="mt-1.5 text-xs leading-5 text-ink-2">{c.n}</p>
          </Card>
        ))}
      </div>
      <Card className="mt-4">
        <p className="text-sm font-semibold text-ink">What the ad should say (from this video’s comments)</p>
        {advice.length ? (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-ink-2">
            {advice.map((a) => <li key={a}>{a.charAt(0).toUpperCase() + a.slice(1)}.</li>)}
            {!r.title_style.question && <li>Ask a question in the title: Milestone 1 found question titles got more views.</li>}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-ink-2">Viewers raise no topic more negatively than average. Keep the message the video already has.</p>
        )}
      </Card>
    </Section>
  );
}

function CommentsTable({ comments }: { comments: AnalysedComment[] }) {
  const [sentiment, setSentiment] = useState<"all" | AnalysedComment["sentiment"]>("all");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(50);
  const filtered = comments.filter((c) => (sentiment === "all" || c.sentiment === sentiment) && (!query || c.comment.toLowerCase().includes(query.toLowerCase())));
  return (
    <Card>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div role="tablist" aria-label="Filter by sentiment" className="flex rounded-full border border-line p-0.5 text-xs">
          {(["all", "positive", "neutral", "negative"] as const).map((s) => (
            <button key={s} role="tab" aria-selected={sentiment === s} onClick={() => { setSentiment(s); setShown(50); }}
              className={`rounded-full px-2.5 py-1 capitalize ${sentiment === s ? "bg-surface-2 font-medium text-ink" : "text-ink-2 hover:text-ink"}`}>
              {s} {s === "all" ? comments.length : comments.filter((c) => c.sentiment === s).length}
            </button>
          ))}
        </div>
        <input value={query} onChange={(e) => { setQuery(e.target.value); setShown(50); }} placeholder="Search comments…" aria-label="Search comments"
          className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink outline-none placeholder:text-muted focus:border-accent" />
      </div>
      <ul className="divide-y divide-line">
        {filtered.slice(0, shown).map((c, i) => (
          <li key={i} className="flex gap-3 py-3">
            <span aria-hidden className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: SENT_COLOR[c.sentiment] }} />
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-6 text-ink [overflow-wrap:anywhere]">{c.comment}</p>
              <p className="mt-0.5 text-xs text-muted">
                <span className="capitalize">{c.sentiment}</span> ({Math.round(c.confidence * 100)}% sure) · {c.language} · {c.comment_likes} likes · {c.replies} replies · {c.published}
              </p>
            </div>
          </li>
        ))}
      </ul>
      {filtered.length === 0 && <p className="py-6 text-center text-sm text-ink-2">No comments match.</p>}
      {filtered.length > shown && (
        <button onClick={() => setShown(shown + 100)} className="mt-3 w-full rounded-lg border border-line py-2 text-sm text-ink-2 hover:text-ink">
          Show more ({filtered.length - shown} left)
        </button>
      )}
    </Card>
  );
}
