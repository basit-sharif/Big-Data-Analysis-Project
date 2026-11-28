// Where uploaded images and videos live.
//
//   STORAGE_DRIVER=s3     Backblaze B2 (or Cloudflare R2, or any S3-compatible bucket).
//                         The browser uploads straight to the bucket with a presigned PUT link,
//                         so big videos never pass through this website (Vercel caps request bodies at 4.5 MB).
//   STORAGE_DRIVER=local  (default when no bucket is set) files go to MileStone-4/storage on this computer.
//                         The browser PUTs to /api/storage/local/... with the same kind of signed, expiring link.
//
// The Python worker reads the same keys from the same place (worker/storage.py).
import "server-only";
import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, ListObjectVersionsCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { newId } from "./db";
import { ownerFolder, sign } from "./secrets";

export type UploadKind = "images" | "videos" | "thumbnails";

export const LIMITS: Record<UploadKind, { maxBytes: number; types: string[]; label: string }> = {
  images: { maxBytes: 15 * 1024 * 1024, types: ["image/jpeg", "image/png", "image/webp"], label: "JPG, PNG or WebP up to 15 MB" },
  videos: {
    maxBytes: Number(process.env.MAX_VIDEO_MB || 1024) * 1024 * 1024,
    types: ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", "video/x-msvideo", "video/mpeg"],
    label: `MP4, MOV, WebM, MKV, AVI or MPEG up to ${Number(process.env.MAX_VIDEO_MB || 1024)} MB`,
  },
  // YouTube's own limit for custom thumbnails
  thumbnails: { maxBytes: 2 * 1024 * 1024, types: ["image/jpeg", "image/png"], label: "JPG or PNG up to 2 MB" },
};

const S3_READY = Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY && process.env.S3_ENDPOINT);
export const STORAGE_DRIVER: "s3" | "local" =
  process.env.STORAGE_DRIVER === "local" ? "local" : process.env.STORAGE_DRIVER === "s3" || S3_READY ? "s3" : "local";

export const STORAGE_LABEL =
  STORAGE_DRIVER === "s3"
    ? process.env.S3_ENDPOINT?.includes("backblazeb2") ? "Backblaze B2" : process.env.S3_ENDPOINT?.includes("r2.cloudflarestorage") ? "Cloudflare R2" : "S3 storage"
    : "Local folder (demo)";

/** MileStone-4/storage by default; the worker resolves the same folder. */
export const LOCAL_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.LOCAL_STORAGE_DIR || path.join(process.cwd(), "..", "storage"));

let client: S3Client | null = null;
function s3() {
  if (!S3_READY) throw new Error("S3 storage is selected but S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID or S3_SECRET_ACCESS_KEY is missing");
  client ??= new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION || "auto",
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
    // bucket.s3.region.backblazeb2.com needs a lowercase bucket name; s3.region.backblazeb2.com/Bucket works for any name
    forcePathStyle: true,
    // Newer AWS SDKs add CRC checksums to every upload by default; B2 and R2 presigned PUTs fail with them.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}
const BUCKET = process.env.S3_BUCKET!;

const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
  "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/x-matroska": "mkv", "video/x-msvideo": "avi", "video/mpeg": "mpg",
};

/** The folder a user's files of one kind go in. Registering a file checks the key starts with this. */
export const keyPrefix = (owner: string, kind: UploadKind) => `users/${ownerFolder(owner)}/${kind}/`;

export function newKey(owner: string, kind: UploadKind, contentType: string) {
  return `${keyPrefix(owner, kind)}${newId()}.${EXT[contentType] ?? "bin"}`;
}

/** Only keys we generate: letters, digits, dot, dash, slash. Stops "../" tricks in the local driver. */
export function safeKey(key: string) {
  return /^users\/[0-9a-f]{16}\/(images|videos|thumbnails)\/[0-9a-f]{32}\.[a-z0-9]{2,5}$/.test(key);
}

const UPLOAD_TTL = 60 * 60; // an upload link works for 1 hour
const VIEW_TTL = 6 * 60 * 60; // a preview link works for 6 hours

/** A link the browser can PUT the file to, plus the headers it must send. */
export async function uploadUrl(key: string, contentType: string): Promise<{ url: string; headers: Record<string, string> }> {
  if (STORAGE_DRIVER === "s3") {
    const url = await getSignedUrl(s3(), new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }), { expiresIn: UPLOAD_TTL });
    return { url, headers: { "Content-Type": contentType } };
  }
  return { url: localUrl("PUT", key, UPLOAD_TTL), headers: { "Content-Type": contentType } };
}

/** A link for <img>/<video> to show a stored file. */
export async function viewUrl(key: string, downloadName?: string): Promise<string> {
  if (STORAGE_DRIVER === "s3") {
    return getSignedUrl(
      s3(),
      new GetObjectCommand({
        Bucket: BUCKET,
        Key: key,
        ...(downloadName ? { ResponseContentDisposition: `attachment; filename="${downloadName.replace(/["\\\r\n]/g, "")}"` } : {}),
      }),
      { expiresIn: VIEW_TTL },
    );
  }
  const url = localUrl("GET", key, VIEW_TTL);
  return downloadName ? `${url}&download=${encodeURIComponent(downloadName)}` : url;
}

/** Size of a stored file, or null if it isn't there (used to confirm an upload really finished). */
export async function sizeOf(key: string): Promise<number | null> {
  if (STORAGE_DRIVER === "s3") {
    try {
      const head = await s3().send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
      return head.ContentLength ?? null;
    } catch {
      return null;
    }
  }
  try {
    return (await stat(localPath(key))).size;
  } catch {
    return null;
  }
}

export async function remove(key: string) {
  if (!safeKey(key)) return;
  if (STORAGE_DRIVER === "s3") {
    // Backblaze B2 keeps every version of a file by default, and a plain delete only hides it (it still
    // takes up space). So delete each stored version by its ID, which removes the file for good.
    const list = await s3().send(new ListObjectVersionsCommand({ Bucket: BUCKET, Prefix: key }));
    const versions = [...(list.Versions ?? []), ...(list.DeleteMarkers ?? [])].filter((v) => v.Key === key && v.VersionId);
    if (!versions.length) await s3().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
    for (const v of versions) await s3().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key, VersionId: v.VersionId }));
  } else {
    await rm(localPath(key), { force: true });
  }
}

// ---------- local driver ----------

export function localPath(key: string) {
  if (!safeKey(key)) throw new Error("Bad storage key");
  return path.join(/*turbopackIgnore: true*/ LOCAL_DIR, ...key.split("/"));
}

export async function ensureLocalDir(key: string) {
  await mkdir(path.dirname(localPath(key)), { recursive: true });
}

function localUrl(method: "GET" | "PUT", key: string, ttl: number) {
  const exp = Math.floor(Date.now() / 1000) + ttl;
  return `/api/storage/local/${key}?exp=${exp}&sig=${sign(`${method}:${key}:${exp}`)}`;
}
