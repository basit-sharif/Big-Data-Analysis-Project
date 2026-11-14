// POST /api/analyze  {url}  -> starts an analysis job on the Python service for the signed-in user.
import { NextResponse } from "next/server";
import { currentUser } from "@/auth";
import { ServiceError, startJob } from "@/lib/pipeline-client";

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  if (url.length < 5 || url.length > 500) {
    return NextResponse.json({ error: "Paste a YouTube video link." }, { status: 400 });
  }
  try {
    const job = await startJob(url, user.email);
    return NextResponse.json({ jobId: job.job_id, position: job.position });
  } catch (e) {
    const err = e instanceof ServiceError ? e : new ServiceError("Could not start the analysis.");
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
