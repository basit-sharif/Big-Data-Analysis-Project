import Link from "next/link";
import { Suspense } from "react";
import { currentUser } from "@/auth";
import { AnalyzeForm } from "@/components/analyze-form";
import { listAnalyses } from "@/lib/analyses";
import { AnalysisCards } from "@/components/analysis-cards";

/** A YouTube link passed in the address (?url=...), e.g. from the Project 4 publisher's "Analyse comments" button. */
function youtubeLink(v: string | string[] | undefined) {
  const s = typeof v === "string" ? v.trim().slice(0, 300) : "";
  return /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(s) ? s : "";
}

async function PrefilledForm({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const sp = await searchParams;
  return <AnalyzeForm initialUrl={youtubeLink(sp.url)} />;
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <div>
      <section className="max-w-3xl">
        <p className="text-sm font-medium text-accent">Milestone 3 · Analyse any YouTube video</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">What do viewers think, and where should the ad money go?</h1>
        <p className="mt-4 text-base leading-7 text-ink-2">
          Paste a video link. We fetch its comments, run them through <strong className="text-ink">Milestone 1</strong> (cleaning, language,
          AI sentiment, topics and viewer requests), score the video against its channel, and feed that into the{" "}
          <strong className="text-ink">Milestone 2</strong> budget engine to plan how to promote it.
        </p>
      </section>

      <div className="mt-8 rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_var(--ring)] sm:p-6">
        <Suspense fallback={<AnalyzeForm />}>
          <PrefilledForm searchParams={searchParams} />
        </Suspense>
        <p className="mt-3 text-xs text-muted">Up to 2,000 of the most relevant comments are analysed. This usually takes under a minute.</p>
      </div>

      <section className="mt-12">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Your recent analyses</h2>
          <Link href="/history" className="text-sm text-accent hover:underline">See all</Link>
        </div>
        <Suspense fallback={<p className="mt-4 text-sm text-ink-2">Loading…</p>}>
          <Recent />
        </Suspense>
      </section>

      <section className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { href: "/project", t: "Project overview", d: "How the three milestones fit together, and the headline results." },
          { href: "/content", t: "PakWheels YouTube study", d: "Milestone 1 on 7,915 comments from 114 PakWheels review videos." },
          { href: "/optimizer", t: "Budget optimizer", d: "Milestone 2's engine on 10 million ad records stored in TiDB." },
        ].map((c) => (
          <Link key={c.href} href={c.href} className="rounded-2xl border border-line bg-surface p-5 hover:border-accent">
            <p className="font-semibold text-ink">{c.t}</p>
            <p className="mt-1.5 text-sm leading-6 text-ink-2">{c.d}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}

async function Recent() {
  const user = await currentUser();
  if (!user) return null;
  const items = await listAnalyses(user.email, 6);
  if (!items.length) return <p className="mt-4 text-sm text-ink-2">Nothing yet. Paste a link above to analyse your first video.</p>;
  return <AnalysisCards items={items} />;
}
