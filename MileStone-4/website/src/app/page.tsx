import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { AutoRefresh, LocalTime } from "@/components/client";
import { PostList } from "@/components/post-list";
import { ButtonLink, Card, Notice, PageHeader, Section, StatTile } from "@/components/ui";
import { displayStatus, getAccount, latestHeartbeat, listPosts, storageUsed, type PostStatus } from "@/lib/data";
import { bytes, nowMs, plural, relative } from "@/lib/format";
import { ANALYSER_URL } from "@/lib/constants";
import { STORAGE_LABEL } from "@/lib/storage";

/**
 * The scheduler counts as online if it checked in recently. A continuous one checks every 30 s;
 * one run by a scheduled job (GitHub Actions, every 5 min but often late) gets a longer window.
 */
const ONLINE_WINDOW_MS: Record<string, number> = { loop: 5 * 60_000, tick: 5 * 60_000, once: 20 * 60_000 };

export default async function Dashboard() {
  const user = await currentUser();
  if (!user) redirect("/signin");
  const [posts, account, beat, used] = await Promise.all([listPosts(user.email), getAccount(user.email), latestHeartbeat(), storageUsed(user.email)]);

  const now = nowMs();
  const withStatus = posts.map((p) => ({ p, s: displayStatus(p, now) }));
  const count = (s: PostStatus) => withStatus.filter((x) => x.s === s).length;
  const of = (s: PostStatus) => withStatus.filter((x) => x.s === s).map((x) => x.p);

  const upcoming = [...of("pending"), ...of("scheduled")].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)).slice(0, 6);
  const published = of("published").sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? "")).slice(0, 6);
  const failed = of("failed");

  const online = beat ? now - new Date(beat.last_seen).getTime() < (ONLINE_WINDOW_MS[beat.mode] ?? 5 * 60_000) : false;
  // Refresh live while anything is about to happen (due within 10 minutes, or uploading)
  const busy = withStatus.some((x) => x.s === "pending" || (x.s === "scheduled" && new Date(x.p.next_attempt_at).getTime() - now < 10 * 60_000));
  const firstName = user.name?.split(" ")[0];

  return (
    <>
      <AutoRefresh active={busy} />
      <PageHeader
        eyebrow={firstName ? `Hi ${firstName}` : "Dashboard"}
        title="Your publishing schedule"
        actions={
          <>
            <ButtonLink href="/products/new" variant="secondary">New product</ButtonLink>
            <ButtonLink href="/videos/new">Upload video</ButtonLink>
          </>
        }
      >
        Upload a finished product video, pick a time, and it goes to YouTube on its own.
      </PageHeader>

      {!account && (
        <div className="mb-6">
          <Notice>
            <strong>Step 1:</strong> connect your YouTube channel so scheduled videos have somewhere to go.{" "}
            <Link href="/channel" className="font-medium underline">Connect a channel</Link>
          </Notice>
        </div>
      )}
      {!online && posts.some((p) => p.status === "scheduled") && (
        <div className="mb-6">
          <Notice tone="bad">
            The scheduler is offline{beat ? ` (last seen ${relative(beat.last_seen, now)})` : ""}, so nothing will be published until it starts.
            Run <code className="font-mono">python3 worker.py</code> in <code className="font-mono">MileStone-4/worker</code>.
          </Notice>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Scheduled" value={String(count("scheduled"))} tone="scheduled" href="/posts?status=scheduled" note="Waiting for their time" />
        <StatTile label="Pending" value={String(count("pending"))} tone="pending" href="/posts?status=pending" note="Due, uploading or retrying" />
        <StatTile label="Published" value={String(count("published"))} tone="published" href="/posts?status=published" note="Live on YouTube" />
        <StatTile label="Failed" value={String(count("failed"))} tone="failed" href="/posts?status=failed" note="Need your attention" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <p className="text-sm text-ink-2">YouTube channel</p>
          {account ? (
            <div className="mt-2 flex items-center gap-3">
              {account.channel_thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={account.channel_thumb} alt="" referrerPolicy="no-referrer" className="h-10 w-10 rounded-full" />
              ) : (
                <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-ink-2">▶</span>
              )}
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{account.channel_title}</p>
                <p className="text-xs text-muted">{account.is_demo ? "Demo: uploads are simulated" : "Connected"}</p>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-sm text-ink">Not connected</p>
          )}
          <Link href="/channel" className="mt-3 inline-block text-sm font-medium text-accent hover:underline">
            {account ? "Manage" : "Connect"}
          </Link>
        </Card>
        <Card>
          <p className="text-sm text-ink-2">Scheduler</p>
          <p className="mt-2 flex items-center gap-2 font-medium text-ink">
            <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: online ? "var(--st-published)" : "var(--st-failed)" }} />
            {online ? "Online" : "Offline"}
          </p>
          <p className="mt-1 text-xs leading-5 text-muted">
            {beat ? (
              <>Last check <LocalTime iso={beat.last_seen} mode="relative" /> · {beat.mode === "loop" ? "running continuously" : beat.mode === "tick" ? "woken by a cron ping" : "checks every few minutes (GitHub Actions)"}</>
            ) : (
              "Has never run. Start it with python3 worker.py"
            )}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-ink-2">Storage · {STORAGE_LABEL}</p>
          <p className="tabular mt-2 font-medium text-ink">{bytes(used.video_bytes + used.image_bytes)}</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            {plural(used.videos, "video")} ({bytes(used.video_bytes)}) · {plural(used.images, "photo")} ({bytes(used.image_bytes)})
          </p>
        </Card>
      </div>

      {failed.length > 0 && (
        <Section title="Needs attention" intro="These uploads failed. Open one to see why, then retry or change it.">
          <PostList posts={failed} empty="" />
        </Section>
      )}

      <Section title="Coming up" actions={<Link href="/posts" className="text-sm font-medium text-accent hover:underline">Full schedule</Link>}>
        <PostList posts={upcoming} empty="Nothing scheduled. Open a video and choose “Schedule”." />
      </Section>

      <Section title="Recently published">
        <PostList posts={published} empty="Published videos and their YouTube links will appear here." />
      </Section>

      <div className="mt-10 flex flex-col gap-3 rounded-2xl border border-line bg-accent-soft p-5 text-sm leading-6 text-on-accent-soft sm:flex-row sm:items-center sm:justify-between">
        <p>
          <strong>Want to know what viewers think?</strong> Paste any YouTube video into Sentify Analysis for AI comment
          sentiment, topics, viewer requests and a promotion plan.
        </p>
        <a href={ANALYSER_URL} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-full bg-accent px-4 py-2 text-center font-medium text-on-accent hover:opacity-90">
          Analyse a video ↗
        </a>
      </div>
    </>
  );
}
