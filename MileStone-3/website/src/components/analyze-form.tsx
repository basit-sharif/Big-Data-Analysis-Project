"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { JobStatus } from "@/lib/analysis-types";

const STEPS: { stage: JobStatus["stage"]; label: string; detail: string }[] = [
  { stage: "collect", label: "Collect", detail: "Video details and comments from the YouTube Data API" },
  { stage: "clean", label: "Clean", detail: "Remove spam, emoji-only and duplicate comments; tag the language" },
  { stage: "sentiment", label: "AI sentiment", detail: "XLM-RoBERTa labels every comment positive, neutral or negative" },
  { stage: "insights", label: "Insights + plan", detail: "Topics, viewer requests, the video's score, then the Milestone 2 budget plan" },
];
const ORDER = ["queued", "collect", "clean", "sentiment", "insights", "done"];

export function AnalyzeForm({ initialUrl = "" }: { initialUrl?: string }) {
  const router = useRouter();
  const [url, setUrl] = useState(initialUrl);
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<JobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;
    async function poll() {
      try {
        const res = await fetch(`/api/jobs/${jobId}`, { cache: "no-store" });
        const body = await res.json();
        if (cancelled) return;
        if (!res.ok || body.status === "error") {
          setError(body.error ?? "The analysis failed.");
          setJobId(null);
          return;
        }
        setStatus(body);
        if (body.analysisId) {
          router.push(`/analyses/${body.analysisId}`);
          return;
        }
        timer.current = setTimeout(poll, 800);
      } catch {
        if (!cancelled) timer.current = setTimeout(poll, 2000);
      }
    }
    poll();
    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [jobId, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error ?? "Could not start the analysis.");
      return;
    }
    setStatus({ status: "queued", stage: "queued", done: 0, total: 0 });
    setJobId(body.jobId);
  }

  const running = Boolean(jobId);
  const current = ORDER.indexOf(status?.stage ?? "queued");

  return (
    <div>
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="video-url">YouTube video link</label>
        <input
          id="video-url"
          type="text"
          inputMode="url"
          required
          disabled={running}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Paste a YouTube video link, e.g. https://www.youtube.com/watch?v=…"
          className="min-w-0 flex-1 rounded-full border border-line bg-surface px-6 py-3.5 text-base text-ink shadow-[0_1px_6px_var(--ring)] outline-none placeholder:text-muted focus:border-accent disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={running || url.trim().length < 5}
          className="rounded-full bg-accent px-5 py-3 text-base font-medium text-on-accent hover:opacity-90 disabled:opacity-50"
        >
          {running ? "Analysing…" : "Analyse video"}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-line bg-surface px-4 py-3 text-sm text-ink">
          <span aria-hidden className="mr-2 text-bad">▲</span>{error}
        </p>
      )}

      {running && status && (
        <ol className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-live="polite">
          {STEPS.map((s, i) => {
            const idx = ORDER.indexOf(s.stage);
            const state = current > idx ? "done" : current === idx ? "active" : "waiting";
            const showCount = state === "active" && status.total > 0 && (s.stage === "collect" || s.stage === "sentiment");
            return (
              <li key={s.stage} className={`rounded-2xl border p-4 ${state === "active" ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}>
                <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <span aria-hidden className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${state === "waiting" ? "bg-muted text-white" : "bg-accent text-on-accent"}`}>
                    {state === "done" ? "✓" : i + 1}
                  </span>
                  {s.label}
                  {state === "active" && <span className="ml-auto h-2 w-2 animate-pulse rounded-full bg-accent" aria-hidden />}
                </p>
                <p className="mt-1.5 text-xs leading-5 text-ink-2">{s.detail}</p>
                {showCount && (
                  <div className="mt-2">
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${Math.min(100, (status.done / status.total) * 100)}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-muted tabular">{status.done.toLocaleString()} / {status.total.toLocaleString()} comments</p>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {running && status?.stage === "queued" && <p className="mt-3 text-sm text-ink-2">Waiting for the AI model…</p>}
    </div>
  );
}
