import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { currentUser } from "@/auth";
import { PageHeader } from "@/components/ui";
import { listAnalyses } from "@/lib/analyses";
import { AnalysisCards } from "@/components/analysis-cards";
import { DeleteButton } from "@/components/delete-button";
import { RETENTION_DAYS } from "@/lib/retention";

export const metadata: Metadata = { title: "Your analyses" };

export default function HistoryPage() {
  return (
    <div>
      <PageHeader eyebrow="Saved in TiDB Cloud" title="Your analyses">
        Every video you analyse is saved with all its comments and their AI labels, so you can come back to it. Analyses are deleted automatically after {RETENTION_DAYS} days.
      </PageHeader>
      <Suspense fallback={<p className="text-sm text-ink-2">Loading…</p>}>
        <History />
      </Suspense>
    </div>
  );
}

async function History() {
  const user = await currentUser();
  if (!user) return null;
  const items = await listAnalyses(user.email, 100);
  if (!items.length) {
    return <p className="text-sm text-ink-2">Nothing yet. <Link href="/" className="text-accent hover:underline">Analyse your first video</Link>.</p>;
  }
  return (
    <>
      <AnalysisCards items={items} />
      <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-2">Delete everything Sentify has stored for your account ({items.length} {items.length === 1 ? "analysis" : "analyses"} and their comments).</p>
        <DeleteButton label="Delete all my data" redirectTo="/history" confirmText="Delete ALL your analyses and their stored comments? This cannot be undone." />
      </div>
    </>
  );
}
