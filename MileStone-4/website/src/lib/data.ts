// Read queries. Every query is limited to the signed-in user's own rows (owner = their email).
import "server-only";
import { query, utcIso } from "./db";

export type PostStatus = "scheduled" | "pending" | "published" | "failed";

export type Product = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  price: string | null;
  keywords: string | null;
  created_at: string;
  image_count: number;
  video_count: number;
  cover_key: string | null;
};

export type ProductImage = {
  id: string;
  product_id: string;
  storage_key: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  angle: string | null;
  created_at: string;
};

export type Video = {
  id: string;
  product_id: string | null;
  product_name: string | null;
  name: string;
  storage_key: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  created_at: string;
  post_count: number;
  published_count: number;
};

export type Post = {
  id: string;
  video_id: string;
  video_name: string;
  video_key: string;
  product_id: string | null;
  product_name: string | null;
  title: string;
  description: string | null;
  tags: string | null;
  privacy: "public" | "unlisted" | "private";
  category_id: string;
  made_for_kids: number;
  thumbnail_key: string | null;
  scheduled_at: string;
  next_attempt_at: string;
  // uploaded = on YouTube as private, waiting for YouTube to make it public at scheduled_at (YouTube scheduling)
  status: "scheduled" | "pending" | "uploaded" | "published" | "failed";
  attempts: number;
  last_error: string | null;
  youtube_video_id: string | null;
  youtube_url: string | null;
  channel_title: string | null;
  is_demo: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PostEvent = { id: string; at: string; level: "info" | "warn" | "error"; message: string };

export type Account = {
  channel_id: string;
  channel_title: string;
  channel_thumb: string | null;
  is_demo: number;
  scopes: string | null;
  connected_at: string;
};

export type Heartbeat = { name: string; last_seen: string; mode: string; published: number; failed: number };

const fixTimes = <T extends Record<string, unknown>>(row: T, keys: (keyof T)[]): T => {
  const out = { ...row };
  for (const k of keys) out[k] = utcIso(row[k] as string | null) as T[keyof T];
  return out;
};

/**
 * The status the user sees. "Pending" covers a post the worker is uploading right now,
 * one whose time has come but the worker hasn't picked it up yet, and one waiting to retry.
 * A post already on YouTube and waiting for YouTube to release it counts as Scheduled until its time.
 */
export function displayStatus(p: Pick<Post, "status" | "attempts" | "scheduled_at">, now = Date.now()): PostStatus {
  const due = new Date(p.scheduled_at).getTime() <= now;
  if (p.status === "uploaded") return due ? "published" : "scheduled";
  if (p.status !== "scheduled") return p.status;
  return p.attempts > 0 || due ? "pending" : "scheduled";
}

/** Public posts are uploaded early and released by YouTube itself, if the time is at least this far away. */
export const YOUTUBE_SCHEDULING_MIN_MS = 2 * 60_000;

export async function getAccount(owner: string): Promise<Account | null> {
  const rows = await query<Account>(
    "SELECT channel_id, channel_title, channel_thumb, is_demo, scopes, connected_at FROM youtube_accounts WHERE owner = ?",
    [owner],
  );
  return rows[0] ? fixTimes(rows[0], ["connected_at"]) : null;
}

const PRODUCT_COLS = `
  p.id, p.name, p.description, p.category, p.price, p.keywords, p.created_at,
  (SELECT COUNT(*) FROM product_images i WHERE i.product_id = p.id) AS image_count,
  (SELECT COUNT(*) FROM videos v WHERE v.product_id = p.id AND v.owner = p.owner) AS video_count,
  (SELECT i.storage_key FROM product_images i WHERE i.product_id = p.id ORDER BY i.created_at LIMIT 1) AS cover_key`;

export async function listProducts(owner: string): Promise<Product[]> {
  const rows = await query<Product>(`SELECT ${PRODUCT_COLS} FROM products p WHERE p.owner = ? ORDER BY p.created_at DESC`, [owner]);
  return rows.map((r) => fixTimes(r, ["created_at"]));
}

export async function getProduct(owner: string, id: string): Promise<Product | null> {
  const rows = await query<Product>(`SELECT ${PRODUCT_COLS} FROM products p WHERE p.owner = ? AND p.id = ?`, [owner, id]);
  return rows[0] ? fixTimes(rows[0], ["created_at"]) : null;
}

export async function listImages(owner: string, productId: string): Promise<ProductImage[]> {
  const rows = await query<ProductImage>(
    `SELECT id, product_id, storage_key, file_name, content_type, size_bytes, angle, created_at
     FROM product_images WHERE owner = ? AND product_id = ? ORDER BY created_at`,
    [owner, productId],
  );
  return rows.map((r) => fixTimes(r, ["created_at"]));
}

const VIDEO_COLS = `
  v.id, v.product_id, p.name AS product_name, v.name, v.storage_key, v.file_name, v.content_type, v.size_bytes, v.created_at,
  (SELECT COUNT(*) FROM posts s WHERE s.video_id = v.id) AS post_count,
  (SELECT COUNT(*) FROM posts s WHERE s.video_id = v.id AND (s.status = 'published' OR (s.status = 'uploaded' AND s.scheduled_at <= UTC_TIMESTAMP()))) AS published_count`;

export async function listVideos(owner: string, productId?: string): Promise<Video[]> {
  const rows = await query<Video>(
    `SELECT ${VIDEO_COLS} FROM videos v LEFT JOIN products p ON p.id = v.product_id
     WHERE v.owner = ? ${productId ? "AND v.product_id = ?" : ""} ORDER BY v.created_at DESC`,
    productId ? [owner, productId] : [owner],
  );
  return rows.map((r) => fixTimes(r, ["created_at"]));
}

export async function getVideo(owner: string, id: string): Promise<Video | null> {
  const rows = await query<Video>(
    `SELECT ${VIDEO_COLS} FROM videos v LEFT JOIN products p ON p.id = v.product_id WHERE v.owner = ? AND v.id = ?`,
    [owner, id],
  );
  return rows[0] ? fixTimes(rows[0], ["created_at"]) : null;
}

const POST_TIMES: (keyof Post)[] = ["scheduled_at", "next_attempt_at", "published_at", "created_at", "updated_at"];
const POST_COLS = `
  s.id, s.video_id, v.name AS video_name, v.storage_key AS video_key, v.product_id, p.name AS product_name,
  s.title, s.description, s.tags, s.privacy, s.category_id, s.made_for_kids, s.thumbnail_key,
  s.scheduled_at, s.next_attempt_at, s.status, s.attempts, s.last_error, s.youtube_video_id, s.youtube_url,
  s.channel_title, s.is_demo, s.published_at, s.created_at, s.updated_at`;
const POST_FROM = "FROM posts s JOIN videos v ON v.id = s.video_id LEFT JOIN products p ON p.id = v.product_id";

export async function listPosts(owner: string, opts: { videoId?: string } = {}): Promise<Post[]> {
  const rows = await query<Post>(
    `SELECT ${POST_COLS} ${POST_FROM} WHERE s.owner = ? ${opts.videoId ? "AND s.video_id = ?" : ""}
     ORDER BY s.scheduled_at DESC LIMIT 500`,
    opts.videoId ? [owner, opts.videoId] : [owner],
  );
  return rows.map((r) => fixTimes(r, POST_TIMES));
}

export async function getPost(owner: string, id: string): Promise<Post | null> {
  const rows = await query<Post>(`SELECT ${POST_COLS} ${POST_FROM} WHERE s.owner = ? AND s.id = ?`, [owner, id]);
  return rows[0] ? fixTimes(rows[0], POST_TIMES) : null;
}

export async function listEvents(postId: string): Promise<PostEvent[]> {
  const rows = await query<PostEvent>("SELECT id, at, level, message FROM post_events WHERE post_id = ? ORDER BY at DESC LIMIT 100", [postId]);
  return rows.map((r) => fixTimes(r, ["at"]));
}

export async function storageUsed(owner: string): Promise<{ videos: number; images: number; video_bytes: number; image_bytes: number }> {
  const [row] = await query<{ videos: number; images: number; video_bytes: number | null; image_bytes: number | null }>(
    `SELECT
       (SELECT COUNT(*) FROM videos WHERE owner = ?) AS videos,
       (SELECT COALESCE(SUM(size_bytes), 0) FROM videos WHERE owner = ?) AS video_bytes,
       (SELECT COUNT(*) FROM product_images WHERE owner = ?) AS images,
       (SELECT COALESCE(SUM(size_bytes), 0) FROM product_images WHERE owner = ?) AS image_bytes`,
    [owner, owner, owner, owner],
  );
  return { videos: row.videos, images: row.images, video_bytes: Number(row.video_bytes ?? 0), image_bytes: Number(row.image_bytes ?? 0) };
}

/** The most recent check-in from any worker. */
export async function latestHeartbeat(): Promise<Heartbeat | null> {
  const rows = await query<Heartbeat>("SELECT name, last_seen, mode, published, failed FROM worker_heartbeat ORDER BY last_seen DESC LIMIT 1");
  return rows[0] ? fixTimes(rows[0], ["last_seen"]) : null;
}
