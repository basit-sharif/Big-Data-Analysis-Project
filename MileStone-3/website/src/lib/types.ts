// Shapes of the data the website shows. The TiDB tables and views in db/schema.sql follow these.

export type Sentiment = "positive" | "neutral" | "negative";
export type Platform = "Facebook" | "Instagram" | "Google" | "TikTok" | "YouTube";

// ---------- Milestone 1: YouTube content ----------
export interface M1Summary {
  channel: string;
  subscribers: number;
  videos_collected: number;
  review_videos: number;
  comments_collected: number;
  comments_clean: number;
  sentiment: Record<Sentiment, number>; // % of comments
  avg_likes: Record<Sentiment, number>;
  typical_video: { views: number; engagement_rate: number; comment_mood: number };
  best_day: string;
  best_hour: number;
}
export interface LanguageRow extends Record<Sentiment, number> {
  language: string;
  comments: number;
}
export interface FormatRow {
  format: string;
  videos: number;
  median_views: number;
  engagement_rate: number;
  comment_mood: number;
  score: number;
}
export interface StyleRow {
  feature: string;
  videos_with: number;
  views_with: number;
  views_without: number;
  score_with: number;
  score_without: number;
}
export interface DayRow {
  day: string;
  videos: number;
  median_views: number;
  score: number;
}
export interface TopicRow {
  topic: string;
  comments: number;
  share: number;
  negative: number;
  positive: number;
  mood: number;
}
export interface DemandRow {
  car: string;
  requests: number;
  likes: number;
  demand: number;
  on_channel: string;
}
export interface Recommendation {
  rank: number;
  video_idea: string;
  suggested_title: string;
  why: string;
  example_request: string;
  post_on: string;
  cover: string;
}

// ---------- Milestone 2: advertising ----------
export interface KpiRow {
  impressions: number;
  clicks: number;
  spend: number;
  conversions: number;
  revenue: number;
  ctr: number; // %
  cpc: number; // Rs
  cpa: number; // Rs
  cvr: number; // %
  roas: number;
}
export interface PlatformKpi extends KpiRow {
  platform: Platform;
  share: number; // % of past spend
}
export interface CampaignKpi extends KpiRow {
  campaign: string;
}
export interface CampaignPlatformRow {
  campaign: string;
  platform: Platform;
  roas: number;
  spend: number;
}
export type AudienceDimension = "age" | "gender" | "city" | "device";
export type AudienceRow = KpiRow & Partial<Record<AudienceDimension, string>>;
export interface MonthRow {
  month: string;
  spend: number;
  revenue: number;
  roas: number;
}
export interface WeekdayRow {
  platform: Platform;
  weekday: string;
  cvr: number;
}
export interface WeekRow {
  platform: Platform;
  week: number;
  spend: number;
  revenue: number;
}
export interface Curve {
  a: number;
  b: number;
  max_weekly_spend: number;
  avg_weekly_spend: number;
  past_share: number;
  average_roas: number;
}
export interface Benchmark {
  runs: { records: number; pandas: number; mapreduce: number; spark: number }[];
  workers: { workers: number; seconds: number }[];
  pandas_memory_gb: { records: number; gb: number }[];
  spark_startup_s: number;
  ram_gb: number;
  cores: number;
  file_mb: Record<string, number>;
}
export interface EngineSettings {
  budget: number;
  weeks: number;
  min_share: number;
  step: number;
}
