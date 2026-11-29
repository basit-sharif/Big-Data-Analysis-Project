"use server";
// Everything a user can change. Each action checks who is signed in and only touches that user's rows.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { CATEGORIES, PRIVACY } from "./constants";
import { YOUTUBE_SCHEDULING_MIN_MS } from "./data";
import { execute, newId, query, toDbTime } from "./db";
import { decrypt } from "./secrets";
import { keyPrefix, LIMITS, newKey, remove, safeKey, sizeOf, uploadUrl, type UploadKind } from "./storage";
import { revoke } from "./youtube";

export type FormState = { error?: string; ok?: string } | undefined;

async function owner() {
  const user = await currentUser();
  if (!user) redirect("/signin");
  return user.email;
}

const now = () => toDbTime(new Date());
const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function logEvent(postId: string, level: "info" | "warn" | "error", message: string) {
  await execute("INSERT INTO post_events (id, post_id, at, level, message) VALUES (?, ?, UTC_TIMESTAMP(3), ?, ?)", [newId(), postId, level, message]);
}

function refresh() {
  revalidatePath("/", "layout");
}

// ---------------- products ----------------

function productFields(fd: FormData) {
  const name = text(fd, "name");
  if (!name) return { error: "Give the product a name." };
  if (name.length > 200) return { error: "The name is too long (200 characters at most)." };
  const keywords = text(fd, "keywords");
  if (keywords.length > 500) return { error: "Keywords are too long (500 characters at most)." };
  return {
    values: [name, text(fd, "description").slice(0, 10000) || null, text(fd, "category").slice(0, 100) || null, text(fd, "price").slice(0, 50) || null, keywords || null],
  };
}

export async function createProduct(_: FormState, fd: FormData): Promise<FormState> {
  const me = await owner();
  const f = productFields(fd);
  if (f.error) return { error: f.error };
  const id = newId();
  await execute(
    "INSERT INTO products (id, owner, name, description, category, price, keywords, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [id, me, ...f.values!, now(), now()],
  );
  refresh();
  redirect(`/products/${id}`);
}

export async function updateProduct(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const me = await owner();
  const f = productFields(fd);
  if (f.error) return { error: f.error };
  const r = await execute(
    "UPDATE products SET name = ?, description = ?, category = ?, price = ?, keywords = ?, updated_at = ? WHERE id = ? AND owner = ?",
    [...f.values!, now(), id, me],
  );
  if (!r.rowsAffected) return { error: "Product not found." };
  refresh();
  return { ok: "Saved." };
}

export async function deleteProduct(id: string) {
  const me = await owner();
  const images = await query<{ storage_key: string }>("SELECT storage_key FROM product_images WHERE product_id = ? AND owner = ?", [id, me]);
  const used = await query<{ n: number }>(
    "SELECT COUNT(*) AS n FROM posts WHERE owner = ? AND status IN ('scheduled', 'pending') AND thumbnail_key IN (SELECT storage_key FROM product_images WHERE product_id = ?)",
    [me, id],
  );
  if (used[0].n > 0) return { error: "A scheduled post uses one of this product's photos as its thumbnail. Change that post first." };
  await Promise.all(images.map((i) => remove(i.storage_key)));
  await execute("DELETE FROM product_images WHERE product_id = ? AND owner = ?", [id, me]);
  await execute("UPDATE videos SET product_id = NULL WHERE product_id = ? AND owner = ?", [id, me]); // keep the videos
  await execute("DELETE FROM products WHERE id = ? AND owner = ?", [id, me]);
  refresh();
  redirect("/products");
}

// ---------------- uploads ----------------

/** Step 1 of every upload: check the file and get a signed link to PUT it to. */
export async function prepareUpload(kind: UploadKind, file: { type: string; size: number }) {
  const me = await owner();
  const lim = LIMITS[kind];
  if (!lim) return { error: "Unknown upload type." };
  if (!lim.types.includes(file.type)) return { error: `This file type isn't supported. Use ${lim.label}.` };
  if (!(file.size > 0)) return { error: "The file is empty." };
  if (file.size > lim.maxBytes) return { error: `The file is too big. Use ${lim.label}.` };
  const key = newKey(me, kind, file.type);
  return { key, ...(await uploadUrl(key, file.type)) };
}

/** Step 3: make sure the file really arrived in storage, in this user's folder, and isn't bigger than allowed. */
async function confirmUpload(me: string, kind: UploadKind, key: string) {
  if (!safeKey(key) || !key.startsWith(keyPrefix(me, kind))) throw new Error("That upload doesn't belong to you.");
  const size = await sizeOf(key);
  if (size === null) throw new Error("The upload didn't reach storage. Please try again.");
  if (size > LIMITS[kind].maxBytes) {
    await remove(key);
    throw new Error("The file is too big.");
  }
  return size;
}

type Uploaded = { key: string; fileName: string; contentType: string };

export async function addImages(productId: string, files: (Uploaded & { angle: string })[]) {
  const me = await owner();
  const p = await query<{ id: string }>("SELECT id FROM products WHERE id = ? AND owner = ?", [productId, me]);
  if (!p.length) return { error: "Product not found." };
  try {
    for (const f of files) {
      const size = await confirmUpload(me, "images", f.key);
      await execute(
        "INSERT INTO product_images (id, product_id, owner, storage_key, file_name, content_type, size_bytes, angle, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))",
        [newId(), productId, me, f.key, f.fileName.slice(0, 255), f.contentType, size, f.angle.slice(0, 50) || null],
      );
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  refresh();
  return { ok: true };
}

export async function setImageAngle(id: string, angle: string) {
  const me = await owner();
  await execute("UPDATE product_images SET angle = ? WHERE id = ? AND owner = ?", [angle.slice(0, 50) || null, id, me]);
  refresh();
}

export async function deleteImage(id: string) {
  const me = await owner();
  const rows = await query<{ storage_key: string }>("SELECT storage_key FROM product_images WHERE id = ? AND owner = ?", [id, me]);
  if (!rows.length) return { error: "Photo not found." };
  const used = await query<{ n: number }>(
    "SELECT COUNT(*) AS n FROM posts WHERE owner = ? AND thumbnail_key = ? AND status IN ('scheduled', 'pending')",
    [me, rows[0].storage_key],
  );
  if (used[0].n > 0) return { error: "A scheduled post uses this photo as its thumbnail. Change that post first." };
  await remove(rows[0].storage_key);
  await execute("DELETE FROM product_images WHERE id = ? AND owner = ?", [id, me]);
  refresh();
  return { ok: true };
}

// ---------------- videos ----------------

export async function addVideo(v: Uploaded & { name: string; productId: string | null }) {
  const me = await owner();
  try {
    const size = await confirmUpload(me, "videos", v.key);
    if (v.productId) {
      const p = await query<{ id: string }>("SELECT id FROM products WHERE id = ? AND owner = ?", [v.productId, me]);
      if (!p.length) throw new Error("Product not found.");
    }
    const id = newId();
    const name = v.name.trim().slice(0, 200) || v.fileName.replace(/\.[^.]+$/, "").slice(0, 200);
    await execute(
      "INSERT INTO videos (id, owner, product_id, name, storage_key, file_name, content_type, size_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))",
      [id, me, v.productId || null, name, v.key, v.fileName.slice(0, 255), v.contentType, size],
    );
    refresh();
    return { id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

export async function updateVideo(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const me = await owner();
  const name = text(fd, "name");
  if (!name) return { error: "Give the video a name." };
  const productId = text(fd, "product_id") || null;
  if (productId) {
    const p = await query<{ id: string }>("SELECT id FROM products WHERE id = ? AND owner = ?", [productId, me]);
    if (!p.length) return { error: "Product not found." };
  }
  await execute("UPDATE videos SET name = ?, product_id = ? WHERE id = ? AND owner = ?", [name.slice(0, 200), productId, id, me]);
  refresh();
  return { ok: "Saved." };
}

export async function deleteVideo(id: string) {
  const me = await owner();
  const v = await query<{ storage_key: string }>("SELECT storage_key FROM videos WHERE id = ? AND owner = ?", [id, me]);
  if (!v.length) return { error: "Video not found." };
  const busy = await query<{ n: number }>("SELECT COUNT(*) AS n FROM posts WHERE video_id = ? AND status = 'pending'", [id]);
  if (busy[0].n > 0) return { error: "This video is being uploaded to YouTube right now. Try again in a minute." };
  const posts = await query<{ id: string; thumbnail_key: string | null }>("SELECT id, thumbnail_key FROM posts WHERE video_id = ? AND owner = ?", [id, me]);
  for (const p of posts) await dropPost(me, p.id, p.thumbnail_key);
  await remove(v[0].storage_key);
  await execute("DELETE FROM videos WHERE id = ? AND owner = ?", [id, me]);
  refresh();
  redirect("/videos");
}

// ---------------- posts (schedules) ----------------

export async function savePost(postId: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const me = await owner();

  const account = await query<{ is_demo: number }>("SELECT is_demo FROM youtube_accounts WHERE owner = ?", [me]);
  if (!account.length) return { error: "Connect a YouTube channel first (Channel page)." };

  const videoId = text(fd, "video_id");
  const video = await query<{ id: string }>("SELECT id FROM videos WHERE id = ? AND owner = ?", [videoId, me]);
  if (!video.length) return { error: "Video not found." };

  const title = text(fd, "title");
  if (!title) return { error: "Add a title." };
  if (title.length > 100) return { error: "YouTube titles can be 100 characters at most." };
  const description = text(fd, "description");
  if (new TextEncoder().encode(description).length > 5000) return { error: "YouTube descriptions can be 5,000 bytes at most." };
  if (/[<>]/.test(title + description)) return { error: "YouTube doesn't allow < or > in titles and descriptions." };

  const tags = [...new Set(text(fd, "tags").split(",").map((t) => t.trim().replace(/[<>"]/g, "")).filter(Boolean))];
  // YouTube counts each tag's length, plus quotes around tags with spaces, plus the commas: 500 at most
  const tagChars = tags.reduce((n, t) => n + t.length + (t.includes(" ") ? 2 : 0), 0) + Math.max(0, tags.length - 1);
  if (tagChars > 500) return { error: `Tags are too long for YouTube (${tagChars} of 500 characters).` };

  const privacy = text(fd, "privacy");
  if (!PRIVACY.some((p) => p.id === privacy)) return { error: "Choose who can see the video." };
  const category = text(fd, "category_id");
  if (!CATEGORIES.some((c) => c.id === category)) return { error: "Choose a category." };
  const kids = fd.get("made_for_kids") === "yes" ? 1 : 0;

  const when = new Date(text(fd, "scheduled_at"));
  if (Number.isNaN(when.getTime())) return { error: "Pick a date and time." };
  const nowMs = Date.now();
  if (when.getTime() < nowMs - 2 * 60_000) return { error: "That time has already passed. Pick a time in the future, or choose “Publish now”." };
  if (when.getTime() > nowMs + 366 * 86_400_000) return { error: "Pick a time within the next year." };
  const scheduledAt = toDbTime(new Date(Math.max(when.getTime(), nowMs)));
  // Public posts for later: upload now as private and let YouTube release them at the exact time.
  // YouTube can only schedule private -> public, so unlisted and private posts are uploaded at their time.
  const youtubeSchedules = privacy === "public" && when.getTime() - nowMs > YOUTUBE_SCHEDULING_MIN_MS;
  const nextAttempt = youtubeSchedules ? toDbTime(new Date(nowMs)) : scheduledAt;

  // Thumbnail: none, one of the product's photos, or a separately uploaded image
  let thumb: string | null = null;
  const t = text(fd, "thumbnail");
  if (t.startsWith("image:")) {
    const img = await query<{ storage_key: string; size_bytes: number; content_type: string }>(
      "SELECT storage_key, size_bytes, content_type FROM product_images WHERE id = ? AND owner = ?",
      [t.slice(6), me],
    );
    if (!img.length) return { error: "That photo no longer exists." };
    if (img[0].size_bytes > LIMITS.thumbnails.maxBytes || !LIMITS.thumbnails.types.includes(img[0].content_type)) {
      return { error: "YouTube thumbnails must be a JPG or PNG up to 2 MB. Pick another photo or upload a thumbnail." };
    }
    thumb = img[0].storage_key;
  } else if (t.startsWith("upload:")) {
    try {
      await confirmUpload(me, "thumbnails", t.slice(7));
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
    thumb = t.slice(7);
  }

  const values = [title, description || null, tags.join(",") || null, privacy, category, kids, thumb, scheduledAt];
  let id = postId;
  if (postId) {
    const old = await query<{ status: string; thumbnail_key: string | null }>("SELECT status, thumbnail_key FROM posts WHERE id = ? AND owner = ?", [postId, me]);
    if (!old.length) return { error: "Post not found." };
    if (old[0].status === "pending") return { error: "This video is being uploaded right now, so it can't be changed." };
    if (old[0].status === "published" || old[0].status === "uploaded") {
      return { error: "This video is already on YouTube. Change it in YouTube Studio." };
    }
    // Reset to a fresh schedule; a failed post gets another set of tries
    await execute(
      `UPDATE posts SET title = ?, description = ?, tags = ?, privacy = ?, category_id = ?, made_for_kids = ?, thumbnail_key = ?,
         scheduled_at = ?, next_attempt_at = ?, status = 'scheduled', attempts = 0, last_error = NULL, locked_at = NULL, updated_at = ?
       WHERE id = ? AND owner = ? AND status IN ('scheduled', 'failed')`,
      [...values, nextAttempt, now(), postId, me],
    );
    if (old[0].thumbnail_key && old[0].thumbnail_key !== thumb && old[0].thumbnail_key.includes("/thumbnails/")) await remove(old[0].thumbnail_key);
    await logEvent(postId, "info", `Schedule edited: publish at ${scheduledAt} UTC as ${privacy}${youtubeSchedules ? " (uploaded early; YouTube makes it public at that time)" : ""}.`);
  } else {
    id = newId();
    await execute(
      `INSERT INTO posts (id, owner, video_id, title, description, tags, privacy, category_id, made_for_kids, thumbnail_key,
         scheduled_at, next_attempt_at, status, attempts, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', 0, ?, ?)`,
      [id, me, videoId, ...values, nextAttempt, now(), now()],
    );
    await logEvent(
      id,
      "info",
      `Scheduled: publish at ${scheduledAt} UTC as ${privacy}${youtubeSchedules ? " (uploaded early; YouTube makes it public at that time)" : ""}${account[0].is_demo ? " (demo channel)" : ""}.`,
    );
  }
  refresh();
  redirect(`/posts/${id}`);
}

async function dropPost(me: string, id: string, thumbKey: string | null) {
  await execute("DELETE FROM post_events WHERE post_id = ?", [id]);
  await execute("DELETE FROM posts WHERE id = ? AND owner = ?", [id, me]);
  // A separately uploaded thumbnail belongs to this post only; a product photo stays
  if (thumbKey?.includes("/thumbnails/")) await remove(thumbKey);
}

export async function deletePost(id: string) {
  const me = await owner();
  const rows = await query<{ status: string; thumbnail_key: string | null; video_id: string }>(
    "SELECT status, thumbnail_key, video_id FROM posts WHERE id = ? AND owner = ?",
    [id, me],
  );
  if (!rows.length) return { error: "Post not found." };
  if (rows[0].status === "pending") return { error: "This video is being uploaded right now. Try again in a minute." };
  await dropPost(me, id, rows[0].thumbnail_key);
  refresh();
  redirect(`/videos/${rows[0].video_id}`);
}

export async function retryPost(id: string) {
  const me = await owner();
  const r = await execute(
    `UPDATE posts SET status = 'scheduled', attempts = 0, last_error = NULL, next_attempt_at = UTC_TIMESTAMP(), updated_at = UTC_TIMESTAMP()
     WHERE id = ? AND owner = ? AND status = 'failed'`,
    [id, me],
  );
  if (r.rowsAffected) await logEvent(id, "info", "Retry requested by you: the scheduler will try again within a minute.");
  refresh();
}

export async function publishNow(id: string) {
  const me = await owner();
  const r = await execute(
    `UPDATE posts SET scheduled_at = UTC_TIMESTAMP(), next_attempt_at = UTC_TIMESTAMP(), updated_at = UTC_TIMESTAMP()
     WHERE id = ? AND owner = ? AND status = 'scheduled'`,
    [id, me],
  );
  if (r.rowsAffected) await logEvent(id, "info", "Moved to now by you: the scheduler will publish it within a minute.");
  refresh();
}

// ---------------- YouTube channel ----------------

/** A pretend channel for trying everything before the YouTube API is set up. Nothing reaches YouTube. */
export async function connectDemo() {
  const me = await owner();
  await execute(
    `INSERT INTO youtube_accounts (owner, channel_id, channel_title, channel_thumb, refresh_token_enc, scopes, is_demo, connected_at)
     VALUES (?, 'demo', 'Demo channel', NULL, NULL, NULL, 1, ?)
     ON DUPLICATE KEY UPDATE channel_id = 'demo', channel_title = 'Demo channel', channel_thumb = NULL,
       refresh_token_enc = NULL, scopes = NULL, is_demo = 1, connected_at = VALUES(connected_at)`,
    [me, now()],
  );
  refresh();
  redirect("/channel?connected=demo");
}

export async function disconnectYoutube() {
  const me = await owner();
  const rows = await query<{ refresh_token_enc: string | null }>("SELECT refresh_token_enc FROM youtube_accounts WHERE owner = ?", [me]);
  if (rows[0]?.refresh_token_enc) {
    try {
      await revoke(decrypt(rows[0].refresh_token_enc));
    } catch {
      // the key changed or the token is already gone: deleting it below is what matters
    }
  }
  await execute("DELETE FROM youtube_accounts WHERE owner = ?", [me]);
  refresh();
  redirect("/channel?disconnected=1");
}
