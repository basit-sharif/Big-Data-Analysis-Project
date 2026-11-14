-- TiDB Cloud Starter (MySQL-compatible) schema for the Milestone 3 website.
-- Each table/view matches one function in src/lib/data.ts and one type in src/lib/types.ts.
-- db/load_data.py runs this file and then loads the data, so you normally don't run it by hand.

-- =====================================================================
-- Milestone 1: YouTube content (results of the Milestone 1 notebooks)
-- =====================================================================
DROP VIEW IF EXISTS m2_overall_kpis, m2_platform_kpis, m2_campaign_kpis, m2_campaign_platform,
  m2_audience, m2_monthly, m2_weekday_cvr, m2_weekly, m2_period;
DROP TABLE IF EXISTS m1_summary, m1_comments, m1_sentiment_by_language, m1_format_scores,
  m1_title_styles, m1_day_scores, m1_topics, m1_car_demand, m1_recommendations,
  m2_ads, m2_curves, m2_benchmark_runs, m2_benchmark_workers, m2_engine_settings;

CREATE TABLE m1_summary (                       -- getM1Summary(): one row
  channel             VARCHAR(100) NOT NULL,
  subscribers         INT NOT NULL,
  videos_collected    INT NOT NULL,
  review_videos       INT NOT NULL,
  comments_collected  INT NOT NULL,
  comments_clean      INT NOT NULL,
  positive_pct        DOUBLE NOT NULL,
  neutral_pct         DOUBLE NOT NULL,
  negative_pct        DOUBLE NOT NULL,
  avg_likes_positive  DOUBLE NOT NULL,
  avg_likes_neutral   DOUBLE NOT NULL,
  avg_likes_negative  DOUBLE NOT NULL,
  typical_views       DOUBLE NOT NULL,
  typical_engagement  DOUBLE NOT NULL,
  typical_mood        DOUBLE NOT NULL,
  best_day            VARCHAR(20) NOT NULL,
  best_hour           INT NOT NULL
);

CREATE TABLE m1_comments (                      -- the 7,915 AI-labelled comments (raw data)
  id             BIGINT AUTO_RANDOM PRIMARY KEY,
  video_id       VARCHAR(20) NOT NULL,
  title          VARCHAR(300) NOT NULL,
  comment        TEXT NOT NULL,
  comment_likes  INT NOT NULL,
  replies        INT NOT NULL,
  published      DATETIME NOT NULL,
  language       VARCHAR(20) NOT NULL,
  sentiment      VARCHAR(10) NOT NULL,
  confidence     DOUBLE NOT NULL,
  KEY (video_id),
  KEY (sentiment)
);

CREATE TABLE m1_sentiment_by_language (         -- getSentimentByLanguage()
  language  VARCHAR(20) PRIMARY KEY,
  comments  INT NOT NULL,
  positive  DOUBLE NOT NULL,
  neutral   DOUBLE NOT NULL,
  negative  DOUBLE NOT NULL
);

CREATE TABLE m1_format_scores (                 -- getFormatScores()
  format           VARCHAR(50) PRIMARY KEY,
  videos           INT NOT NULL,
  median_views     INT NOT NULL,
  engagement_rate  DOUBLE NOT NULL,
  comment_mood     DOUBLE NOT NULL,
  score            DOUBLE NOT NULL
);

CREATE TABLE m1_title_styles (                  -- getTitleStyles()
  feature        VARCHAR(50) PRIMARY KEY,
  videos_with    INT NOT NULL,
  views_with     INT NOT NULL,
  views_without  INT NOT NULL,
  score_with     DOUBLE NOT NULL,
  score_without  DOUBLE NOT NULL
);

CREATE TABLE m1_day_scores (                    -- getDayScores()
  day           VARCHAR(20) PRIMARY KEY,
  videos        INT NOT NULL,
  median_views  INT NOT NULL,
  score         DOUBLE NOT NULL
);

CREATE TABLE m1_topics (                        -- getTopics()
  topic     VARCHAR(60) PRIMARY KEY,
  comments  INT NOT NULL,
  share     DOUBLE NOT NULL,
  negative  DOUBLE NOT NULL,
  positive  DOUBLE NOT NULL,
  mood      DOUBLE NOT NULL
);

CREATE TABLE m1_car_demand (                    -- getCarDemand()
  car         VARCHAR(60) PRIMARY KEY,
  requests    INT NOT NULL,
  likes       INT NOT NULL,
  demand      DOUBLE NOT NULL,
  on_channel  VARCHAR(200) NOT NULL
);

CREATE TABLE m1_recommendations (               -- getRecommendations()
  `rank`           INT PRIMARY KEY,
  video_idea       VARCHAR(200) NOT NULL,
  suggested_title  VARCHAR(300) NOT NULL,
  why              VARCHAR(500) NOT NULL,
  example_request  VARCHAR(1000) NOT NULL,
  post_on          VARCHAR(100) NOT NULL,
  cover            VARCHAR(1000) NOT NULL
);

-- =====================================================================
-- Milestone 2: advertising. The raw records go in m2_ads; the KPI views
-- calculate from it, always from summed totals.
-- =====================================================================
CREATE TABLE m2_ads (
  id           BIGINT AUTO_RANDOM PRIMARY KEY,
  date         DATE NOT NULL,
  campaign     VARCHAR(30) NOT NULL,
  platform     VARCHAR(20) NOT NULL,
  impressions  INT NOT NULL,
  clicks       INT NOT NULL,
  spend        DECIMAL(12, 2) NOT NULL,
  conversions  INT NOT NULL,
  revenue      DECIMAL(14, 2) NOT NULL,
  age          VARCHAR(10) NOT NULL,
  gender       VARCHAR(10) NOT NULL,
  city         VARCHAR(20) NOT NULL,
  device       VARCHAR(10) NOT NULL
);

CREATE VIEW m2_overall_kpis AS                  -- getOverallKpis()
SELECT SUM(impressions) AS impressions, SUM(clicks) AS clicks, SUM(spend) AS spend,
       SUM(conversions) AS conversions, SUM(revenue) AS revenue,
       SUM(clicks) * 100 / SUM(impressions) AS ctr,
       SUM(spend) / SUM(clicks) AS cpc,
       SUM(spend) / SUM(conversions) AS cpa,
       SUM(conversions) * 100 / SUM(clicks) AS cvr,
       SUM(revenue) / SUM(spend) AS roas
FROM m2_ads;

CREATE VIEW m2_platform_kpis AS                 -- getPlatformKpis()
SELECT platform,
       SUM(impressions) AS impressions, SUM(clicks) AS clicks, SUM(spend) AS spend,
       SUM(conversions) AS conversions, SUM(revenue) AS revenue,
       SUM(clicks) * 100 / SUM(impressions) AS ctr,
       SUM(spend) / SUM(clicks) AS cpc,
       SUM(spend) / SUM(conversions) AS cpa,
       SUM(conversions) * 100 / SUM(clicks) AS cvr,
       SUM(revenue) / SUM(spend) AS roas,
       SUM(spend) * 100 / SUM(SUM(spend)) OVER () AS share
FROM m2_ads GROUP BY platform;

CREATE VIEW m2_campaign_kpis AS                 -- getCampaignKpis()
SELECT campaign,
       SUM(impressions) AS impressions, SUM(clicks) AS clicks, SUM(spend) AS spend,
       SUM(conversions) AS conversions, SUM(revenue) AS revenue,
       SUM(clicks) * 100 / SUM(impressions) AS ctr,
       SUM(spend) / SUM(clicks) AS cpc,
       SUM(spend) / SUM(conversions) AS cpa,
       SUM(conversions) * 100 / SUM(clicks) AS cvr,
       SUM(revenue) / SUM(spend) AS roas
FROM m2_ads GROUP BY campaign;

CREATE VIEW m2_campaign_platform AS             -- getCampaignPlatform()
SELECT campaign, platform, SUM(spend) AS spend, SUM(revenue) / SUM(spend) AS roas
FROM m2_ads GROUP BY campaign, platform;

CREATE VIEW m2_audience AS                      -- getAudience(): one row per dimension and group
SELECT dimension, grp,
       SUM(impressions) AS impressions, SUM(clicks) AS clicks, SUM(spend) AS spend,
       SUM(conversions) AS conversions, SUM(revenue) AS revenue,
       SUM(clicks) * 100 / SUM(impressions) AS ctr,
       SUM(spend) / SUM(clicks) AS cpc,
       SUM(spend) / SUM(conversions) AS cpa,
       SUM(conversions) * 100 / SUM(clicks) AS cvr,
       SUM(revenue) / SUM(spend) AS roas
FROM (
  SELECT 'age' AS dimension, age AS grp, impressions, clicks, spend, conversions, revenue FROM m2_ads
  UNION ALL SELECT 'gender', gender, impressions, clicks, spend, conversions, revenue FROM m2_ads
  UNION ALL SELECT 'city', city, impressions, clicks, spend, conversions, revenue FROM m2_ads
  UNION ALL SELECT 'device', device, impressions, clicks, spend, conversions, revenue FROM m2_ads
) d
GROUP BY dimension, grp;

CREATE VIEW m2_monthly AS                       -- getMonthly()
SELECT DATE_FORMAT(date, '%Y-%m') AS month, SUM(spend) AS spend, SUM(revenue) AS revenue,
       SUM(revenue) / SUM(spend) AS roas
FROM m2_ads GROUP BY DATE_FORMAT(date, '%Y-%m');

CREATE VIEW m2_weekday_cvr AS                   -- getWeekdayCvr()
SELECT platform, DAYNAME(date) AS weekday, SUM(conversions) * 100 / SUM(clicks) AS cvr
FROM m2_ads GROUP BY platform, DAYNAME(date);

CREATE VIEW m2_weekly AS                        -- getWeekly(): full 7-day weeks only
SELECT platform, FLOOR(DATEDIFF(date, '2025-01-01') / 7) AS week,
       SUM(spend) AS spend, SUM(revenue) AS revenue
FROM m2_ads
GROUP BY platform, FLOOR(DATEDIFF(date, '2025-01-01') / 7)
HAVING COUNT(DISTINCT date) = 7;

CREATE VIEW m2_period AS                        -- getPeriod()
SELECT MIN(date) AS start_date, MAX(date) AS end_date, COUNT(*) AS records FROM m2_ads;

-- Results that come from the notebooks (Python), not from SQL
CREATE TABLE m2_curves (                        -- getCurves(): fitted by scipy in Step 3
  platform          VARCHAR(20) PRIMARY KEY,
  a                 DOUBLE NOT NULL,
  b                 DOUBLE NOT NULL,
  max_weekly_spend  DOUBLE NOT NULL,
  avg_weekly_spend  DOUBLE NOT NULL,
  past_share        DOUBLE NOT NULL,
  average_roas      DOUBLE NOT NULL,
  true_slope        DOUBLE NULL                  -- known only because the data is simulated
);

CREATE TABLE m2_benchmark_runs (                -- getBenchmark()
  records           INT PRIMARY KEY,
  pandas            DOUBLE NOT NULL,
  mapreduce         DOUBLE NOT NULL,
  spark             DOUBLE NOT NULL,
  pandas_memory_gb  DOUBLE NOT NULL,
  file_mb           DOUBLE NOT NULL
);

CREATE TABLE m2_benchmark_workers (
  workers  INT PRIMARY KEY,
  seconds  DOUBLE NOT NULL
);

CREATE TABLE m2_engine_settings (               -- getEngineSettings() and benchmark facts: one row
  budget           INT NOT NULL,
  weeks            INT NOT NULL,
  min_share        DOUBLE NOT NULL,
  step             INT NOT NULL,
  spark_startup_s  DOUBLE NOT NULL,
  ram_gb           INT NOT NULL,
  cores            INT NOT NULL
);

CREATE OR REPLACE VIEW m2_audience_platform AS  -- getYouTubeAudience(): audience groups within one platform
SELECT platform, dimension, grp,
       SUM(spend) AS spend, SUM(revenue) / SUM(spend) AS roas, SUM(conversions) * 100 / SUM(clicks) AS cvr
FROM (
  SELECT platform, 'age' AS dimension, age AS grp, spend, revenue, conversions, clicks FROM m2_ads
  UNION ALL SELECT platform, 'gender', gender, spend, revenue, conversions, clicks FROM m2_ads
  UNION ALL SELECT platform, 'city', city, spend, revenue, conversions, clicks FROM m2_ads
  UNION ALL SELECT platform, 'device', device, spend, revenue, conversions, clicks FROM m2_ads
) d
GROUP BY platform, dimension, grp;

-- =====================================================================
-- Milestone 3 app: each signed-in user's video analyses. Never dropped by db/load_data.py.
-- =====================================================================
CREATE TABLE IF NOT EXISTS app_analyses (
  id                 BIGINT AUTO_RANDOM PRIMARY KEY,
  job_id             VARCHAR(40) NOT NULL UNIQUE,
  user_email         VARCHAR(200) NOT NULL,
  user_name          VARCHAR(200) NULL,
  video_id           VARCHAR(20) NOT NULL,
  title              VARCHAR(300) NOT NULL,
  channel            VARCHAR(200) NOT NULL,
  thumbnail          VARCHAR(300) NULL,
  views              BIGINT NOT NULL,
  comments_analyzed  INT NOT NULL,
  positive_pct       DOUBLE NOT NULL,
  neutral_pct        DOUBLE NOT NULL,
  negative_pct       DOUBLE NOT NULL,
  video_score        DOUBLE NULL,
  result             JSON NOT NULL,              -- everything else the result page shows
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY (user_email, created_at)
);

CREATE TABLE IF NOT EXISTS app_comments (         -- every analysed comment, with its AI label
  id           BIGINT AUTO_RANDOM PRIMARY KEY,
  analysis_id  BIGINT NOT NULL,
  comment      TEXT NOT NULL,
  likes        INT NOT NULL,
  replies      INT NOT NULL,
  published    DATETIME NOT NULL,
  language     VARCHAR(20) NOT NULL,
  sentiment    VARCHAR(10) NOT NULL,
  confidence   DOUBLE NOT NULL,
  KEY (analysis_id)
);
