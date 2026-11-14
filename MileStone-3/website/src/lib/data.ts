// The ONLY place the website gets its data from.
//
// With DATABASE_URL set (in .env.local, or on Vercel), every function queries TiDB Cloud through
// the serverless driver. Without it, the site falls back to the sample data in src/data/sample-data.json.
// Results are cached for an hour ("use cache"), so the database is not hit on every page view.
import "server-only";
import { cacheLife } from "next/cache";
import sample from "@/data/sample-data.json";
import type {
  AudienceDimension, AudienceRow, Benchmark, CampaignKpi, CampaignPlatformRow, Curve, DayRow,
  DemandRow, EngineSettings, FormatRow, KpiRow, LanguageRow, M1Summary, MonthRow, Platform,
  PlatformKpi, Recommendation, StyleRow, TopicRow, WeekRow, WeekdayRow,
} from "./types";

const m1 = sample.milestone1;
const m2 = sample.milestone2;

export { DATA_SOURCE } from "./db";
import { DATA_SOURCE } from "./db";

import { query } from "./db";

const KPI = "impressions, clicks, spend, conversions, revenue, ctr, cpc, cpa, cvr, roas";

interface SummaryRow {
  channel: string; subscribers: number; videos_collected: number; review_videos: number;
  comments_collected: number; comments_clean: number; positive_pct: number; neutral_pct: number;
  negative_pct: number; avg_likes_positive: number; avg_likes_neutral: number; avg_likes_negative: number;
  typical_views: number; typical_engagement: number; typical_mood: number; best_day: string; best_hour: number;
}

// ---------- Milestone 1 ----------
export async function getM1Summary(): Promise<M1Summary> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") {
    return {
      channel: m1.channel, subscribers: m1.subscribers, videos_collected: m1.videos_collected,
      review_videos: m1.review_videos, comments_collected: m1.comments_collected,
      comments_clean: m1.comments_clean, sentiment: m1.sentiment, avg_likes: m1.avg_likes,
      typical_video: m1.typical_video, best_day: m1.best_day, best_hour: m1.best_hour,
    };
  }
  const [r] = await query<SummaryRow>("SELECT * FROM m1_summary LIMIT 1");
  return {
    channel: r.channel, subscribers: r.subscribers, videos_collected: r.videos_collected,
    review_videos: r.review_videos, comments_collected: r.comments_collected, comments_clean: r.comments_clean,
    sentiment: { positive: r.positive_pct, neutral: r.neutral_pct, negative: r.negative_pct },
    avg_likes: { positive: r.avg_likes_positive, neutral: r.avg_likes_neutral, negative: r.avg_likes_negative },
    typical_video: { views: r.typical_views, engagement_rate: r.typical_engagement, comment_mood: r.typical_mood },
    best_day: r.best_day, best_hour: r.best_hour,
  };
}
export async function getSentimentByLanguage(): Promise<LanguageRow[]> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m1.by_language;
  return query("SELECT language, comments, positive, neutral, negative FROM m1_sentiment_by_language ORDER BY comments DESC");
}
export async function getFormatScores(): Promise<FormatRow[]> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m1.by_format;
  return query("SELECT format, videos, median_views, engagement_rate, comment_mood, score FROM m1_format_scores ORDER BY score DESC");
}
export async function getTitleStyles(): Promise<StyleRow[]> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m1.by_style;
  return query("SELECT feature, videos_with, views_with, views_without, score_with, score_without FROM m1_title_styles");
}
export async function getDayScores(): Promise<DayRow[]> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m1.by_day;
  return query("SELECT day, videos, median_views, score FROM m1_day_scores ORDER BY score DESC");
}
export async function getTopics(): Promise<TopicRow[]> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m1.topics;
  return query("SELECT topic, comments, share, negative, positive, mood FROM m1_topics ORDER BY comments DESC");
}
export async function getCarDemand(): Promise<DemandRow[]> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m1.demand;
  return query("SELECT car, requests, likes, demand, on_channel FROM m1_car_demand ORDER BY demand DESC LIMIT 10");
}
export async function getRecommendations(): Promise<Recommendation[]> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m1.recommendations as Recommendation[];
  return query("SELECT `rank`, video_idea, suggested_title, why, example_request, post_on, cover FROM m1_recommendations ORDER BY `rank`");
}

// ---------- Milestone 2 ----------
export async function getPeriod(): Promise<{ start: string; end: string; records: number }> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return { start: m2.period.start, end: m2.period.end, records: 10_000_000 };
  const [r] = await query<{ start_date: string; end_date: string; records: number }>(
    "SELECT DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date, DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date, records FROM m2_period");
  return { start: r.start_date, end: r.end_date, records: r.records };
}
export async function getOverallKpis(): Promise<KpiRow> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m2.overall;
  const [r] = await query<KpiRow>(`SELECT ${KPI} FROM m2_overall_kpis`);
  return r;
}
export async function getPlatformKpis(): Promise<PlatformKpi[]> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m2.platforms as PlatformKpi[];
  return query(`SELECT platform, ${KPI}, share FROM m2_platform_kpis ORDER BY platform`);
}
export async function getCampaignKpis(): Promise<CampaignKpi[]> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m2.campaigns;
  return query(`SELECT campaign, ${KPI} FROM m2_campaign_kpis ORDER BY campaign`);
}
export async function getCampaignPlatform(): Promise<CampaignPlatformRow[]> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m2.campaign_platform as CampaignPlatformRow[];
  return query("SELECT campaign, platform, roas, spend FROM m2_campaign_platform ORDER BY campaign, platform");
}
export async function getAudience(): Promise<Record<AudienceDimension, AudienceRow[]>> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m2.audience;
  const rows = await query<KpiRow & { dimension: AudienceDimension; grp: string }>(`SELECT dimension, grp, ${KPI} FROM m2_audience ORDER BY dimension, grp`);
  const out = { age: [], gender: [], city: [], device: [] } as Record<AudienceDimension, AudienceRow[]>;
  for (const { dimension, grp, ...kpis } of rows) out[dimension].push({ ...kpis, [dimension]: grp });
  return out;
}
export async function getMonthly(): Promise<MonthRow[]> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m2.monthly;
  return query("SELECT month, spend, revenue, roas FROM m2_monthly ORDER BY month");
}
export async function getWeekdayCvr(): Promise<WeekdayRow[]> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m2.weekday_cvr as WeekdayRow[];
  return query("SELECT platform, weekday, cvr FROM m2_weekday_cvr");
}
export async function getWeekly(): Promise<WeekRow[]> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m2.weekly as WeekRow[];
  return query("SELECT platform, week, spend, revenue FROM m2_weekly ORDER BY platform, week");
}
export async function getCurves(): Promise<Record<Platform, Curve>> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m2.curves as Record<Platform, Curve>;
  const rows = await query<Curve & { platform: Platform }>(
    "SELECT platform, a, b, max_weekly_spend, avg_weekly_spend, past_share, average_roas FROM m2_curves");
  return Object.fromEntries(rows.map(({ platform, ...c }) => [platform, c])) as Record<Platform, Curve>;
}
export async function getTrueSlopes(): Promise<Record<Platform, number>> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m2.true_slope;
  const rows = await query<{ platform: Platform; true_slope: number }>("SELECT platform, true_slope FROM m2_curves");
  return Object.fromEntries(rows.map((r) => [r.platform, r.true_slope])) as Record<Platform, number>;
}
export async function getBenchmark(): Promise<Benchmark> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m2.benchmark;
  const [runs, workers, [s]] = await Promise.all([
    query<{ records: number; pandas: number; mapreduce: number; spark: number; pandas_memory_gb: number; file_mb: number }>(
      "SELECT records, pandas, mapreduce, spark, pandas_memory_gb, file_mb FROM m2_benchmark_runs ORDER BY records"),
    query<{ workers: number; seconds: number }>("SELECT workers, seconds FROM m2_benchmark_workers ORDER BY workers"),
    query<{ spark_startup_s: number; ram_gb: number; cores: number }>("SELECT spark_startup_s, ram_gb, cores FROM m2_engine_settings LIMIT 1"),
  ]);
  const label: Record<number, string> = { 10000: "10k", 100000: "100k", 1000000: "1m", 10000000: "10m" };
  return {
    runs: runs.map(({ records, pandas, mapreduce, spark }) => ({ records, pandas, mapreduce, spark })),
    workers,
    pandas_memory_gb: runs.map((r) => ({ records: r.records, gb: r.pandas_memory_gb })),
    file_mb: Object.fromEntries(runs.map((r) => [label[r.records] ?? String(r.records), r.file_mb])),
    spark_startup_s: s.spark_startup_s, ram_gb: s.ram_gb, cores: s.cores,
  };
}
export async function getEngineSettings(): Promise<EngineSettings> {
  "use cache";
  cacheLife("hours");
  if (DATA_SOURCE === "sample") return m2.engine;
  const [r] = await query<EngineSettings>("SELECT budget, weeks, min_share, step FROM m2_engine_settings LIMIT 1");
  return r;
}

// ---------- Milestone 2, for one video's promotion plan ----------
export interface YouTubeTargeting {
  campaign: string;
  campaignRoas: number;
  age: string;
  cities: string[];
  device: string;
  bestDay: string;
}
export async function getYouTubeTargeting(): Promise<YouTubeTargeting> {
  "use cache";
  cacheLife("hours");
  const [grid, weekday] = await Promise.all([getCampaignPlatform(), getWeekdayCvr()]);
  const best = grid.filter((g) => g.platform === "YouTube").sort((a, b) => b.roas - a.roas)[0];
  const day = weekday.filter((w) => w.platform === "YouTube").sort((a, b) => b.cvr - a.cvr)[0];

  // Best audience groups for YouTube (only groups with at least 5% of YouTube's spend)
  let groups: { dimension: string; grp: string; spend: number; roas: number }[];
  if (DATA_SOURCE === "sample") {
    const a = m2.audience as Record<string, (KpiRow & Record<string, string | number>)[]>;
    groups = Object.entries(a).flatMap(([dimension, rows]) => rows.map((r) => ({ dimension, grp: String(r[dimension]), spend: r.spend, roas: r.roas })));
  } else {
    groups = await query("SELECT dimension, grp, spend, roas FROM m2_audience_platform WHERE platform = 'YouTube'");
  }
  const top = (dimension: string, n: number) => {
    const rows = groups.filter((g) => g.dimension === dimension);
    const total = rows.reduce((s, r) => s + r.spend, 0);
    return rows.filter((r) => r.spend / total >= 0.05).sort((x, y) => y.roas - x.roas).slice(0, n).map((r) => r.grp);
  };
  return {
    campaign: best?.campaign ?? "New Car Leads",
    campaignRoas: best?.roas ?? 0,
    age: top("age", 1)[0] ?? "",
    cities: top("city", 2),
    device: top("device", 1)[0] ?? "",
    bestDay: day?.weekday ?? "Tuesday",
  };
}
