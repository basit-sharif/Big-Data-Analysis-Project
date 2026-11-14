// Talks to the Python pipeline service (MileStone-3/service), which runs Milestone 1 on a video.
// The browser never calls the service directly: only these server functions do, with the shared token.
import "server-only";
import type { AnalysedComment, AnalysisResult } from "./analysis-types";

const BASE = process.env.PIPELINE_URL ?? "http://127.0.0.1:8000";
const TOKEN = process.env.PIPELINE_TOKEN ?? "";

export class ServiceError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      ...init,
      cache: "no-store",
      headers: { "Content-Type": "application/json", "X-Service-Token": TOKEN, ...(init.headers ?? {}) },
    });
  } catch {
    throw new ServiceError(
      process.env.NODE_ENV === "development"
        ? "The analysis service isn't running. Start it with: cd MileStone-3/service && python3 -m uvicorn app:app --port 8000"
        : "Couldn't reach the analysis service. It may be waking up; please try again in a minute.",
      503,
    );
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (typeof body.detail === "string") throw new ServiceError(body.detail, res.status);
    // A sleeping host (e.g. a Hugging Face Space) answers with an HTML "starting" page and a 5xx code
    if (res.status >= 500) throw new ServiceError("The analysis service is starting up. Please try again in a minute.", 503);
    throw new ServiceError("The analysis service returned an error.", res.status);
  }
  return body as T;
}

export function startJob(url: string, owner: string) {
  return call<{ job_id: string; position: number }>("/jobs", { method: "POST", body: JSON.stringify({ url, owner }) });
}

export type ServiceJob = {
  id: string;
  status: "queued" | "running" | "done" | "error";
  stage: "queued" | "collect" | "clean" | "sentiment" | "insights" | "done";
  done: number;
  total: number;
  error: string | null;
  result?: AnalysisResult & { comments: AnalysedComment[] };
};

export function getJob(jobId: string, owner: string) {
  return call<ServiceJob>(`/jobs/${encodeURIComponent(jobId)}?owner=${encodeURIComponent(owner)}`);
}
