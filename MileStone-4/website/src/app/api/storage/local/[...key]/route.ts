// The local stand-in for Backblaze B2: the browser PUTs files here and <img>/<video> GET them,
// using signed links from src/lib/storage.ts. This route is skipped by the proxy (see proxy.ts),
// so large videos are streamed to disk instead of being held in memory; the signature is the check.
import { createReadStream, createWriteStream } from "node:fs";
import { rename, rm, stat } from "node:fs/promises";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { NextRequest } from "next/server";
import { verify } from "@/lib/secrets";
import { LIMITS, STORAGE_DRIVER, ensureLocalDir, localPath, safeKey, type UploadKind } from "@/lib/storage";

type Ctx = { params: Promise<{ key: string[] }> };

async function check(req: NextRequest, ctx: Ctx, method: "GET" | "PUT") {
  if (STORAGE_DRIVER !== "local") return { error: new Response("Local storage is turned off", { status: 404 }) };
  const key = (await ctx.params).key.join("/");
  const exp = Number(req.nextUrl.searchParams.get("exp"));
  const sig = req.nextUrl.searchParams.get("sig") ?? "";
  if (!safeKey(key) || !verify(`${method}:${key}:${exp}`, sig)) return { error: new Response("Bad link", { status: 403 }) };
  if (!(exp > Date.now() / 1000)) return { error: new Response("This link has expired. Reload the page.", { status: 403 }) };
  return { key };
}

const TYPES: Record<string, string> = {
  jpg: "image/jpeg", png: "image/png", webp: "image/webp",
  mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska", avi: "video/x-msvideo", mpg: "video/mpeg",
};

export async function GET(req: NextRequest, ctx: Ctx) {
  const { key, error } = await check(req, ctx, "GET");
  if (error) return error;
  const file = localPath(key);
  let size: number;
  try {
    size = (await stat(file)).size;
  } catch {
    return new Response("Not found", { status: 404 });
  }
  const headers: Record<string, string> = {
    "Content-Type": TYPES[key.split(".").pop()!] ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  };
  const download = req.nextUrl.searchParams.get("download");
  if (download) headers["Content-Disposition"] = `attachment; filename="${download.replace(/["\\\r\n]/g, "")}"`;

  // Video players ask for byte ranges so they can seek
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (m && size > 0) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(body, {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }
  const body = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(body, { headers: { ...headers, "Content-Length": String(size) } });
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { key, error } = await check(req, ctx, "PUT");
  if (error) return error;
  if (!req.body) return new Response("Empty upload", { status: 400 });
  const kind = key.split("/")[2] as UploadKind;
  const max = LIMITS[kind].maxBytes;
  if (Number(req.headers.get("content-length") ?? 0) > max) return new Response("File is too big", { status: 413 });

  const file = localPath(key);
  const tmp = `${file}.part`;
  await ensureLocalDir(key);
  let written = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _enc, done) {
      written += chunk.length;
      done(written > max ? new Error("File is too big") : null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(req.body as import("node:stream/web").ReadableStream), limit, createWriteStream(tmp));
    await rename(tmp, file);
  } catch (e) {
    await rm(tmp, { force: true });
    return new Response(e instanceof Error ? e.message : "Upload failed", { status: 400 });
  }
  return new Response(null, { status: 200 });
}
