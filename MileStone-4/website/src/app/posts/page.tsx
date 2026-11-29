import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { AutoRefresh } from "@/components/client";
import { PostList } from "@/components/post-list";
import { ButtonLink, PageHeader } from "@/components/ui";
import { STATUS_LABEL } from "@/lib/constants";
import { displayStatus, listPosts, type PostStatus } from "@/lib/data";
import { nowMs } from "@/lib/format";

export const metadata: Metadata = { title: "Schedule" };

const TABS: (PostStatus | "all")[] = ["all", "scheduled", "pending", "published", "failed"];

export default async function PostsPage({ searchParams }: PageProps<"/posts">) {
  const user = await currentUser();
  if (!user) redirect("/signin");
  const sp = await searchParams;
  const tab = (TABS.includes(sp.status as PostStatus) ? sp.status : "all") as PostStatus | "all";
  const posts = await listPosts(user.email);
  const now = nowMs();
  const rows = posts.map((p) => ({ p, s: displayStatus(p, now) }));
  const shown = rows.filter((r) => tab === "all" || r.s === tab).map((r) => r.p);
  // Upcoming first (soonest at the top), then the past (newest at the top)
  const later = (p: (typeof posts)[number]) => ["scheduled", "pending"].includes(displayStatus(p, now));
  const future = shown.filter(later).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const past = shown.filter((p) => !later(p)).sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at));
  const busy = rows.some((r) => r.s === "pending" || (r.s === "scheduled" && new Date(r.p.next_attempt_at).getTime() - now < 10 * 60_000));

  return (
    <>
      <AutoRefresh active={busy} />
      <PageHeader title="Schedule" actions={<ButtonLink href="/videos">Schedule a video</ButtonLink>}>
        Every planned and finished YouTube upload. Open one to edit, retry or delete it.
      </PageHeader>
      <nav aria-label="Filter by status" className="mb-5 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const n = t === "all" ? rows.length : rows.filter((r) => r.s === t).length;
          const active = t === tab;
          return (
            <Link
              key={t}
              href={t === "all" ? "/posts" : `/posts?status=${t}`}
              aria-current={active ? "page" : undefined}
              className={`rounded-full border px-3.5 py-1.5 text-sm ${active ? "border-transparent bg-accent-soft font-medium text-on-accent-soft" : "border-line text-ink-2 hover:bg-surface-2"}`}
            >
              {t === "all" ? "All" : STATUS_LABEL[t]} <span className="tabular text-muted">{n}</span>
            </Link>
          );
        })}
      </nav>
      {future.length > 0 && (
        <>
          <h2 className="mb-3 text-sm font-medium text-ink-2">Upcoming</h2>
          <PostList posts={future} empty="" />
        </>
      )}
      {past.length > 0 && (
        <>
          <h2 className={`mb-3 text-sm font-medium text-ink-2 ${future.length ? "mt-8" : ""}`}>Done</h2>
          <PostList posts={past} empty="" />
        </>
      )}
      {!shown.length && <PostList posts={[]} empty={tab === "all" ? "Nothing scheduled yet. Upload a video, then choose “Schedule”." : `No ${STATUS_LABEL[tab as PostStatus].toLowerCase()} posts.`} />}
    </>
  );
}
