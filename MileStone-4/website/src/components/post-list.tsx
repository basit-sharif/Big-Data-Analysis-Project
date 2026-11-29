import Link from "next/link";
import { analyseLink } from "@/lib/constants";
import { displayStatus, type Post } from "@/lib/data";
import { nowMs } from "@/lib/format";
import { viewUrl } from "@/lib/storage";
import { LocalTime } from "./client";
import { StatusBadge } from "./ui";

/** Posts as a list of rows: thumbnail, title, when, status and the YouTube link once published. */
export async function PostList({ posts, empty, showVideo = true }: { posts: Post[]; empty: string; showVideo?: boolean }) {
  if (!posts.length) return <p className="rounded-2xl border border-dashed border-line bg-surface px-5 py-6 text-sm text-ink-2">{empty}</p>;
  const thumbs = await Promise.all(posts.map((p) => (p.thumbnail_key ? viewUrl(p.thumbnail_key) : null)));
  const now = nowMs();
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
      {posts.map((p, i) => {
        const status = displayStatus(p, now);
        const when = status === "published" && p.published_at ? p.published_at : p.scheduled_at;
        return (
          <li key={p.id} className="relative flex items-center gap-4 px-4 py-3 hover:bg-surface-2 sm:px-5">
            <div className="hidden h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-surface-2 sm:block">
              {thumbs[i] ? (
                // eslint-disable-next-line @next/next/no-img-element -- signed storage links change, so skip next/image
                <img src={thumbs[i]!} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-xl text-muted" aria-hidden>▶</div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <Link href={`/posts/${p.id}`} className="block truncate font-medium text-ink after:absolute after:inset-0">
                {p.title}
              </Link>
              <p className="mt-0.5 text-sm text-ink-2 sm:truncate">
                {status === "published" ? "Published " : status === "failed" ? "Was due " : p.status === "uploaded" ? "On YouTube, goes live " : "Publishes "}
                <LocalTime iso={when} />
                {showVideo && <span className="text-muted"> · {p.product_name ? `${p.product_name} · ` : ""}{p.video_name}</span>}
              </p>
              {status === "failed" && p.last_error && <p className="mt-0.5 line-clamp-1 text-xs text-bad">{p.last_error}</p>}
            </div>
            <div className="relative z-10 flex shrink-0 flex-col items-end gap-1.5">
              <StatusBadge status={status} />
              {p.youtube_url && (
                <a href={p.youtube_url} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-accent hover:underline">
                  Watch on YouTube ↗
                </a>
              )}
              {p.youtube_url && status === "published" && (
                <a href={analyseLink(p.youtube_url)} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-accent hover:underline">
                  Analyse comments ↗
                </a>
              )}
              {status === "published" && p.is_demo === 1 && <span className="text-xs text-muted">Demo, not on YouTube</span>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
