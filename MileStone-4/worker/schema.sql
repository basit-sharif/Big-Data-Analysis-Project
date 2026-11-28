-- Sentify database (TiDB Cloud / MySQL dialect).
-- Create it with:  python3 worker.py init-db
-- All times are stored in UTC. IDs are 32-character hex strings made by the app (uuid4).

CREATE TABLE IF NOT EXISTS products (
  id           VARCHAR(32)  NOT NULL PRIMARY KEY,
  owner        VARCHAR(320) NOT NULL,          -- the signed-in user's email
  name         VARCHAR(200) NOT NULL,
  description  TEXT,
  category     VARCHAR(100),
  price        VARCHAR(50),
  keywords     VARCHAR(500),                   -- default YouTube tags for this product's videos
  created_at   DATETIME     NOT NULL,
  updated_at   DATETIME     NOT NULL,
  KEY idx_products_owner (owner, created_at)
);

-- Photos of a product from different angles (the input for an external video generator)
CREATE TABLE IF NOT EXISTS product_images (
  id           VARCHAR(32)  NOT NULL PRIMARY KEY,
  product_id   VARCHAR(32)  NOT NULL,
  owner        VARCHAR(320) NOT NULL,
  storage_key  VARCHAR(500) NOT NULL,
  file_name    VARCHAR(255) NOT NULL,
  content_type VARCHAR(100) NOT NULL,
  size_bytes   BIGINT       NOT NULL,
  angle        VARCHAR(50),                    -- front, back, side, top, detail, ...
  created_at   DATETIME(3)  NOT NULL,
  KEY idx_images_product (product_id, created_at)
);

-- Finished videos uploaded by the user (made with any external tool)
CREATE TABLE IF NOT EXISTS videos (
  id           VARCHAR(32)  NOT NULL PRIMARY KEY,
  owner        VARCHAR(320) NOT NULL,
  product_id   VARCHAR(32),
  name         VARCHAR(200) NOT NULL,
  storage_key  VARCHAR(500) NOT NULL,
  file_name    VARCHAR(255) NOT NULL,
  content_type VARCHAR(100) NOT NULL,
  size_bytes   BIGINT       NOT NULL,
  created_at   DATETIME(3)  NOT NULL,
  KEY idx_videos_owner (owner, created_at)
);

-- One scheduled YouTube publication of a video
--   status: scheduled -> pending (worker is uploading) -> published | failed
--   a retryable error puts it back to 'scheduled' with a later next_attempt_at
CREATE TABLE IF NOT EXISTS posts (
  id               VARCHAR(32)  NOT NULL PRIMARY KEY,
  owner            VARCHAR(320) NOT NULL,
  video_id         VARCHAR(32)  NOT NULL,
  title            VARCHAR(100) NOT NULL,
  description      TEXT,
  tags             VARCHAR(500),               -- comma-separated
  privacy          VARCHAR(10)  NOT NULL,      -- public | unlisted | private
  category_id      VARCHAR(4)   NOT NULL,
  made_for_kids    TINYINT      NOT NULL DEFAULT 0,
  thumbnail_key    VARCHAR(500),
  scheduled_at     DATETIME     NOT NULL,      -- when the user wants it on YouTube
  next_attempt_at  DATETIME     NOT NULL,      -- = scheduled_at, later after a retryable error
  status           VARCHAR(12)  NOT NULL,
  attempts         INT          NOT NULL DEFAULT 0,
  locked_at        DATETIME,
  last_error       TEXT,
  youtube_video_id VARCHAR(64),
  youtube_url      VARCHAR(200),
  channel_title    VARCHAR(200),
  is_demo          TINYINT      NOT NULL DEFAULT 0,
  published_at     DATETIME,
  created_at       DATETIME     NOT NULL,
  updated_at       DATETIME     NOT NULL,
  KEY idx_posts_due (status, next_attempt_at),
  KEY idx_posts_owner (owner, scheduled_at),
  KEY idx_posts_video (video_id)
);

-- What happened to each post, step by step (shown on the post page)
CREATE TABLE IF NOT EXISTS post_events (
  id       VARCHAR(32)  NOT NULL PRIMARY KEY,
  post_id  VARCHAR(32)  NOT NULL,
  at       DATETIME(3)  NOT NULL,
  level    VARCHAR(8)   NOT NULL,              -- info | warn | error
  message  TEXT         NOT NULL,
  KEY idx_events_post (post_id, at)
);

-- The user's connected YouTube channel. The refresh token is encrypted (AES-256-GCM, TOKEN_KEY).
CREATE TABLE IF NOT EXISTS youtube_accounts (
  owner             VARCHAR(320) NOT NULL PRIMARY KEY,
  channel_id        VARCHAR(64)  NOT NULL,
  channel_title     VARCHAR(200) NOT NULL,
  channel_thumb     VARCHAR(500),
  refresh_token_enc TEXT,                      -- NULL for the demo channel
  scopes            VARCHAR(500),
  is_demo           TINYINT      NOT NULL DEFAULT 0,
  connected_at      DATETIME     NOT NULL
);

-- The scheduler writes here every time it checks for due posts, so the dashboard can show it is alive
CREATE TABLE IF NOT EXISTS worker_heartbeat (
  name      VARCHAR(100) NOT NULL PRIMARY KEY,
  last_seen DATETIME     NOT NULL,
  mode      VARCHAR(20)  NOT NULL,             -- loop | tick | once
  published INT          NOT NULL DEFAULT 0,   -- posts published by this worker since it started
  failed    INT          NOT NULL DEFAULT 0
);
