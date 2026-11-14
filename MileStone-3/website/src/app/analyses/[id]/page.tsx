import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { currentUser } from "@/auth";
import { AnalysisView } from "@/components/views/analysis-view";
import { getAnalysis, getAnalysisComments } from "@/lib/analyses";
import { getCurves, getEngineSettings, getYouTubeTargeting } from "@/lib/data";

export const metadata: Metadata = { title: "Video analysis" };

export default function AnalysisPage({ params }: PageProps<"/analyses/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-ink-2">Loading the analysis…</p>}>
      <Analysis params={params} />
    </Suspense>
  );
}

async function Analysis({ params }: { params: PageProps<"/analyses/[id]">["params"] }) {
  const [{ id }, user] = await Promise.all([params, currentUser()]);
  if (!user) notFound();
  const [analysis, comments, curves, settings, targeting] = await Promise.all([
    getAnalysis(id, user.email), getAnalysisComments(id, user.email), getCurves(), getEngineSettings(), getYouTubeTargeting(),
  ]);
  if (!analysis) notFound();
  return <AnalysisView analysis={analysis} comments={comments} curves={curves} settings={settings} targeting={targeting} />;
}
