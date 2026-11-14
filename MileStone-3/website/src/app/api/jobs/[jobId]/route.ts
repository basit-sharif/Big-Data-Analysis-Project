// GET /api/jobs/:jobId -> progress of an analysis. When it is done, saves it to TiDB once and returns its id.
import { NextResponse } from "next/server";
import { currentUser } from "@/auth";
import { saveAnalysis } from "@/lib/analyses";
import { ServiceError, getJob } from "@/lib/pipeline-client";
import type { JobStatus } from "@/lib/analysis-types";

export async function GET(_request: Request, ctx: RouteContext<"/api/jobs/[jobId]">) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const { jobId } = await ctx.params;
  if (!/^[a-f0-9]{32}$/.test(jobId)) return NextResponse.json({ error: "Unknown job." }, { status: 404 });

  try {
    const job = await getJob(jobId, user.email);
    const status: JobStatus = { status: job.status, stage: job.stage, done: job.done, total: job.total, error: job.error };
    if (job.status === "done" && job.result) {
      status.analysisId = await saveAnalysis(jobId, user, job.result);
    }
    return NextResponse.json(status);
  } catch (e) {
    if (e instanceof ServiceError) {
      const message = e.status === 404 ? "This analysis has expired. Please start it again." : e.message;
      return NextResponse.json({ error: message }, { status: e.status === 404 ? 404 : 502 });
    }
    console.error("saving analysis failed", e);
    return NextResponse.json({ error: "The analysis finished but could not be saved to the database." }, { status: 500 });
  }
}
