// What the Python service (MileStone-3/service) returns for one video, and what we store in TiDB.

export interface VideoInfo {
  id: string;
  title: string;
  channel: string;
  channel_id: string;
  published: string;
  thumbnail: string | null;
  views: number;
  likes: number;
  comment_count: number;
  age_days: number;
}

export interface AnalysisResult {
  video: VideoInfo;
  counts: { fetched: number; clean: number };
  format: string;
  title_style: { question: boolean; roman_urdu: boolean; celebrity: boolean };
  sentiment: { positive: number; neutral: number; negative: number };
  mood: number;
  avg_likes: { positive: number; neutral: number; negative: number };
  by_language: { language: string; comments: number; positive: number; neutral: number; negative: number }[];
  topics: { topic: string; comments: number; share: number; negative: number; positive: number; mood: number; advice: string; negative_comments: number }[];
  concerns: string[];
  requests: { comments: number; cars: { car: string; requests: number; likes: number; demand: number; asked_for: string; example: string }[] };
  engagement_rate: number;
  typical: { views: number; engagement_rate: number; mood: number; videos_used: number; subscribers: number | null } | null;
  score: { views: number; engagement: number; mood: number; score: number } | null;
  top_comments: { positive: TopComment[]; negative: TopComment[] };
  timings: { collect_s: number; clean_s: number; sentiment_s: number; insights_s: number };
  model: string;
}

export interface TopComment {
  comment: string;
  likes: number;
  language: string;
}

export interface AnalysedComment {
  comment: string;
  comment_likes: number;
  replies: number;
  published: string;
  language: string;
  sentiment: "positive" | "neutral" | "negative";
  confidence: number;
}

export interface SavedAnalysis {
  id: string;
  video_id: string;
  title: string;
  channel: string;
  thumbnail: string | null;
  views: number;
  comments_analyzed: number;
  positive_pct: number;
  neutral_pct: number;
  negative_pct: number;
  video_score: number | null;
  created_at: string;
}

export interface JobStatus {
  status: "queued" | "running" | "done" | "error";
  stage: "queued" | "collect" | "clean" | "sentiment" | "insights" | "done";
  done: number;
  total: number;
  error?: string | null;
  analysisId?: string;
}
