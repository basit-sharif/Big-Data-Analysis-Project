"use client";

import { ChartCard } from "@/components/chart-card";
import { HBars, PercentRows, SegmentedBar } from "@/components/charts/html-charts";
import { Columns } from "@/components/charts/recharts";
import { Card, Grid, Legend, PageHeader, Section, StatTile } from "@/components/ui";
import { compact, num, pct, WEEKDAYS } from "@/lib/format";
import type { DayRow, DemandRow, FormatRow, LanguageRow, M1Summary, Recommendation, StyleRow, TopicRow } from "@/lib/types";

const SENTIMENT = [
  { key: "positive", label: "Positive", color: "var(--s1)", ink: "#ffffff" },
  { key: "neutral", label: "Neutral", color: "var(--mid)", ink: "var(--ink)" },
  { key: "negative", label: "Negative", color: "var(--neg)", ink: "#ffffff" },
];

export function ContentView({ m1, languages, formats, styles, days, topics, demand, recs }: {
  m1: M1Summary;
  languages: LanguageRow[];
  formats: FormatRow[];
  styles: StyleRow[];
  days: DayRow[];
  topics: TopicRow[];
  demand: DemandRow[];
  recs: Recommendation[];
}) {
  const likesRatio = m1.avg_likes.positive / ((m1.avg_likes.negative + m1.avg_likes.neutral) / 2);
  const dayOrder = WEEKDAYS.map((d) => days.find((x) => x.day === d)).filter(Boolean) as DayRow[];
  const bestDay = [...days].sort((a, b) => b.score - a.score)[0];
  const styleMax = Math.max(...styles.flatMap((s) => [s.views_with, s.views_without]));

  return (
    <div>
      <PageHeader eyebrow="Milestone 1 · YouTube content" title="What should PakWheels post next?">
        We collected the comments on {m1.review_videos} PakWheels car-review videos and labelled each one positive, neutral or
        negative with the multilingual AI model XLM-RoBERTa. Comments mix English, Urdu and Roman Urdu. Then we found which
        videos, titles and topics work, and what viewers are asking for.
      </PageHeader>

      <Grid>
        <StatTile label="Review videos" value={num(m1.review_videos)} note={`Out of the latest ${num(m1.videos_collected)} on the channel`} />
        <StatTile label="Comments analysed" value={num(m1.comments_clean)} note={`${num(m1.comments_collected)} collected, then spam and duplicates removed`} />
        <StatTile label="Negative comments" value={pct(m1.sentiment.negative)} note={`${pct(m1.sentiment.positive)} positive, ${pct(m1.sentiment.neutral)} neutral`} />
        <StatTile label="Likes on positive comments" value={`${likesRatio.toFixed(1)}×`} note={`${m1.avg_likes.positive.toFixed(2)} likes on average, vs ${m1.avg_likes.negative.toFixed(2)} for negative ones`} />
      </Grid>

      <Section title="How do viewers feel?" intro="Roman Urdu and Urdu comments are noticeably more negative than English ones.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.4fr]">
          <ChartCard
            title="All comments"
            subtitle={`${num(m1.comments_clean)} comments`}
            table={{ columns: [{ key: "s", label: "Sentiment" }, { key: "v", label: "Share", align: "right" }], rows: SENTIMENT.map((s) => ({ s: s.label, v: pct(m1.sentiment[s.key as keyof typeof m1.sentiment]) })) }}
          >
            <SegmentedBar
              parts={SENTIMENT.map((s) => ({ label: s.label, value: m1.sentiment[s.key as keyof typeof m1.sentiment], color: s.color, ink: s.ink }))}
              format={(v) => pct(v)}
            />
            <p className="mt-5 text-sm leading-6 text-ink-2">
              Positive comments get about {likesRatio.toFixed(1)}× as many likes as the others, so the happy viewers are also the most visible.
            </p>
          </ChartCard>
          <ChartCard
            title="By language"
            subtitle="Share of each language's comments"
            table={{
              columns: [{ key: "l", label: "Language" }, { key: "n", label: "Comments", align: "right" }, { key: "p", label: "Positive", align: "right" }, { key: "u", label: "Neutral", align: "right" }, { key: "g", label: "Negative", align: "right" }],
              rows: languages.map((l) => ({ l: l.language, n: num(l.comments), p: pct(l.positive), u: pct(l.neutral), g: pct(l.negative) })),
            }}
          >
            <PercentRows
              rows={languages.map((l) => ({ label: l.language, note: `${num(l.comments)} comments`, values: { positive: l.positive, neutral: l.neutral, negative: l.negative } }))}
              keys={SENTIMENT}
            />
          </ChartCard>
        </div>
      </Section>

      <Section title="What kind of video works?" intro="Each group is scored against a typical video (1.00), combining views, engagement and the AI comment mood.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartCard
            title="Performance score by format"
            subtitle="Above 1.00 beats a typical video"
            table={{
              columns: [{ key: "f", label: "Format" }, { key: "v", label: "Videos", align: "right" }, { key: "m", label: "Median views", align: "right" }, { key: "e", label: "Engagement", align: "right" }, { key: "s", label: "Score", align: "right" }],
              rows: formats.map((f) => ({ f: f.format, v: f.videos, m: num(f.median_views), e: pct(f.engagement_rate, 2), s: f.score.toFixed(2) })),
            }}
          >
            <HBars
              data={formats.map((f) => ({
                label: f.format, value: f.score,
                tip: [{ label: "score", value: f.score.toFixed(2) }, { label: "median views", value: num(f.median_views) }, { label: "comment mood", value: f.comment_mood.toFixed(1) }, { label: "videos", value: String(f.videos) }],
              }))}
              format={(v) => v.toFixed(2)}
              reference={{ value: 1, label: "1.00 = a typical video" }}
            />
          </ChartCard>
          <ChartCard
            title="Title and guest: median views"
            subtitle="Full-length videos, with the feature vs without it"
            table={{
              columns: [{ key: "f", label: "Feature" }, { key: "w", label: "With", align: "right" }, { key: "o", label: "Without", align: "right" }, { key: "n", label: "Videos with", align: "right" }],
              rows: styles.map((s) => ({ f: s.feature, w: num(s.views_with), o: num(s.views_without), n: s.videos_with })),
            }}
            footer="Celebrity owners come from only 4 videos, so treat that one as a hint."
          >
            <div className="mb-4"><Legend items={[{ label: "With the feature", color: "var(--s1)" }, { label: "Without", color: "var(--de)" }]} /></div>
            <ul className="space-y-4">
              {styles.map((s) => (
                <li key={s.feature}>
                  <p className="mb-1.5 text-sm text-ink-2">{s.feature}</p>
                  {[{ v: s.views_with, c: "var(--s1)" }, { v: s.views_without, c: "var(--de)" }].map((b, i) => (
                    <div key={i} className="mb-1 flex items-center gap-2">
                      <span className="h-3.5 rounded-r" style={{ width: `${(b.v / styleMax) * 80}%`, background: b.c }} />
                      <span className="text-xs font-medium text-ink tabular">{compact(b.v)}</span>
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          </ChartCard>
        </div>
      </Section>

      <Section title="When to post" intro={`Each day has 7 to 19 videos, so this is a hint to test, not a rule. Milestone 2 uses these real scores for its YouTube adverts.`}>
        <ChartCard
          title="Performance score by posting day"
          subtitle={`${bestDay.day} is best (${bestDay.score.toFixed(2)}). Best hour: around ${m1.best_hour}:00 PKT`}
          table={{ columns: [{ key: "d", label: "Day" }, { key: "v", label: "Videos", align: "right" }, { key: "m", label: "Median views", align: "right" }, { key: "s", label: "Score", align: "right" }], rows: dayOrder.map((d) => ({ d: d.day, v: d.videos, m: num(d.median_views), s: d.score.toFixed(2) })) }}
        >
          <Columns data={dayOrder} x="day" y="score" name="score" format={(v) => v.toFixed(2)} highlight={(r) => r.day === bestDay.day} xFormat={(d) => d.slice(0, 3)} />
        </ChartCard>
      </Section>

      <Section title="What viewers complain about" intro="Comments are tagged by topic. Mood = % positive − % negative, so below zero means mostly negative.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartCard
            title="Mood by topic"
            subtitle="Trust and the presenter get the harshest comments"
            table={{
              columns: [{ key: "t", label: "Topic" }, { key: "c", label: "Comments", align: "right" }, { key: "n", label: "Negative", align: "right" }, { key: "m", label: "Mood", align: "right" }],
              rows: topics.map((t) => ({ t: t.topic, c: num(t.comments), n: pct(t.negative), m: t.mood.toFixed(1) })),
            }}
          >
            <HBars
              data={[...topics].sort((a, b) => a.mood - b.mood).map((t) => ({
                label: t.topic, value: t.mood,
                tip: [{ label: "mood", value: t.mood.toFixed(1) }, { label: "comments", value: num(t.comments) }, { label: "negative", value: pct(t.negative) }],
              }))}
              format={(v) => (v > 0 ? `+${v.toFixed(0)}` : v.toFixed(0))}
              diverging
              labelWidth="10rem"
            />
          </ChartCard>
          <ChartCard
            title="Cars viewers are asking for"
            subtitle="Demand = requests in the comments + likes ÷ 10"
            table={{
              columns: [{ key: "c", label: "Car" }, { key: "r", label: "Requests", align: "right" }, { key: "l", label: "Likes", align: "right" }, { key: "d", label: "Demand", align: "right" }, { key: "o", label: "Already on channel" }],
              rows: demand.map((d) => ({ c: d.car, r: d.requests, l: d.likes, d: d.demand.toFixed(1), o: d.on_channel })),
            }}
          >
            <HBars
              data={demand.map((d) => ({
                label: d.car, value: d.demand,
                tip: [{ label: "demand", value: d.demand.toFixed(1) }, { label: "requests", value: String(d.requests) }, { label: "likes", value: String(d.likes) }, { label: "on channel", value: d.on_channel }],
              }))}
              format={(v) => v.toFixed(1)}
              labelWidth="9.5rem"
            />
          </ChartCard>
        </div>
      </Section>

      <Section title="What to post next" intro="The ranked plan from Milestone 1. Milestone 2 spends YouTube's ad budget promoting these videos.">
        <ol className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {recs.map((r) => (
            <li key={r.rank}>
              <Card className="h-full">
                <div className="flex items-center gap-2">
                  <span className="grid grid-cols-1 h-7 w-7 place-items-center rounded-full bg-accent text-xs font-semibold text-on-accent">{r.rank}</span>
                  <span className="font-semibold text-ink">{r.video_idea.replace(" | ", ": ")}</span>
                </div>
                <p className="mt-3 text-sm font-medium text-ink">“{r.suggested_title}”</p>
                <p className="mt-2 text-sm leading-6 text-ink-2">{r.why}</p>
                <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-xs leading-5 text-ink-2">Viewer: “{r.example_request}”</p>
              </Card>
            </li>
          ))}
          <li>
            <Card className="h-full">
              <p className="text-sm font-semibold text-ink">How to make them</p>
              <ul className="mt-2 space-y-2 text-sm leading-6 text-ink-2">
                <li>Post on {recs[0]?.post_on}.</li>
                {recs[0]?.cover.split("; ").map((c) => <li key={c}>{c.charAt(0).toUpperCase() + c.slice(1)}.</li>)}
              </ul>
            </Card>
          </li>
        </ol>
      </Section>
    </div>
  );
}
