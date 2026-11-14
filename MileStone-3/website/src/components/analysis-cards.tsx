import Image from "next/image";
import Link from "next/link";
import { num } from "@/lib/format";
import type { SavedAnalysis } from "@/lib/analysis-types";

/** Cards for a user's saved analyses (home page and history page). */
export function AnalysisCards({ items }: { items: SavedAnalysis[] }) {
  return (
    <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((a) => (
        <li key={a.id}>
          <Link href={`/analyses/${a.id}`} className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface hover:border-accent">
            {a.thumbnail && <Image src={a.thumbnail} alt="" width={480} height={270} className="aspect-video w-full object-cover" unoptimized />}
            <div className="flex flex-1 flex-col p-4">
              <p className="line-clamp-2 text-sm font-semibold text-ink">{a.title}</p>
              <p className="mt-1 text-xs text-ink-2">{a.channel} · {num(a.views)} views</p>
              <div className="mt-3 flex h-2 gap-[2px] overflow-hidden rounded-full" aria-label={`${a.positive_pct}% positive, ${a.neutral_pct}% neutral, ${a.negative_pct}% negative`}>
                <span style={{ width: `${a.positive_pct}%`, background: "var(--s1)" }} />
                <span style={{ width: `${a.neutral_pct}%`, background: "var(--mid)" }} />
                <span style={{ width: `${a.negative_pct}%`, background: "var(--neg)" }} />
              </div>
              <p className="mt-2 flex justify-between text-xs text-muted">
                <span>{a.comments_analyzed} comments · {a.negative_pct.toFixed(0)}% negative</span>
                <span>{a.video_score != null ? `score ${a.video_score.toFixed(2)}` : ""}</span>
              </p>
              <p className="mt-1 text-xs text-muted">{a.created_at}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
