// The TiDB Cloud connection (serverless driver over HTTPS), shared by data.ts and analyses.ts.
import "server-only";
import { connect, type Decoders, type FullResult } from "@tidbcloud/serverless";

export const DATA_SOURCE: "sample" | "tidb" = process.env.DATABASE_URL ? "tidb" : "sample";

// Return numbers as numbers. Row IDs are BIGINT AUTO_RANDOM (bigger than JavaScript can hold exactly),
// so queries always select them as text: CAST(id AS CHAR) AS id.
const toNumber = (v: string) => Number(v);
const DECODERS = { DECIMAL: toNumber, BIGINT: toNumber, "UNSIGNED BIGINT": toNumber, DOUBLE: toNumber, FLOAT: toNumber } as Decoders;

const BUILT_IN = new Set(["test", "sys", "mysql", "information_schema", "performance_schema", "metrics_schema"]);

function databaseUrl() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const url = new URL(process.env.DATABASE_URL);
  // db/load_data.py keeps the project in its own database, not one of TiDB's built-in ones
  const db = url.pathname.replace(/^\//, "").toLowerCase();
  if (!db || BUILT_IN.has(db)) url.pathname = "/bigdata_project";
  return url.toString();
}

function conn() {
  return connect({ url: databaseUrl(), decoders: DECODERS });
}

/** Run a read query with optional ? parameters. */
export async function query<T>(sql: string, args: unknown[] = []): Promise<T[]> {
  return (await conn().execute(sql, args)) as T[];
}

/** Run a write and get the number of affected rows. */
export async function execute(sql: string, args: unknown[] = []): Promise<FullResult> {
  return (await conn().execute(sql, args, { fullResult: true })) as FullResult;
}
