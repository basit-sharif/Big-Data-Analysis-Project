// The TiDB Cloud connection (serverless driver over HTTPS). The worker uses the same database.
import "server-only";
import { randomUUID } from "node:crypto";
import { connect, type Decoders, type FullResult } from "@tidbcloud/serverless";

const toNumber = (v: string) => Number(v);
const DECODERS = { DECIMAL: toNumber, BIGINT: toNumber, "UNSIGNED BIGINT": toNumber, DOUBLE: toNumber, FLOAT: toNumber } as Decoders;

const BUILT_IN = new Set(["test", "sys", "mysql", "information_schema", "performance_schema", "metrics_schema", "bigdata_project"]);
export const DB_NAME = process.env.DATABASE_NAME || "sentify_videos";

function databaseUrl() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set. Copy .env.example to .env and add your TiDB connection string.");
  const url = new URL(process.env.DATABASE_URL);
  // Keep this project in its own database (Milestone 3 uses bigdata_project on the same cluster)
  const db = url.pathname.replace(/^\//, "").toLowerCase();
  if (!db || BUILT_IN.has(db)) url.pathname = `/${DB_NAME}`;
  return url.toString();
}

function conn() {
  return connect({ url: databaseUrl(), decoders: DECODERS });
}

export async function query<T>(sql: string, args: unknown[] = []): Promise<T[]> {
  return (await conn().execute(sql, args)) as T[];
}

export async function execute(sql: string, args: unknown[] = []): Promise<FullResult> {
  return (await conn().execute(sql, args, { fullResult: true })) as FullResult;
}

/** A new row id: 32 hex characters (the worker makes the same kind with uuid4().hex). */
export const newId = () => randomUUID().replaceAll("-", "");

/** TiDB returns DATETIME as "2026-11-28 10:00:00" (UTC here). Turn it into an ISO string. */
export function utcIso(v: string | null): string | null {
  if (!v) return null;
  return v.includes("T") ? v : v.replace(" ", "T") + "Z";
}

/** A JavaScript Date as a UTC DATETIME string for TiDB. */
export function toDbTime(d: Date) {
  return d.toISOString().slice(0, 19).replace("T", " ");
}
