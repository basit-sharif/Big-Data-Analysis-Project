import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { ActionButton, AutoRefresh, LocalTime } from "@/components/client";
import { BTN_DANGER, BTN_PRIMARY, BTN_SECONDARY, Card, PageHeader, Section, StatusBadge } from "@/components/ui";
import { deletePost, publishNow, retryPost } from "@/lib/actions";
import { analyseLink, CATEGORIES, PRIVACY } from "@/lib/constants";
import { displayStatus, getPost, listEvents } from "@/lib/data";
import { nowMs } from "@/lib/format";
import { viewUrl } from "@/lib/storage";

export const metadata: Metadata = { title: "Post" };

export default async function PostPage({ params }: PageProps<"/posts/[id]">) {
  const user = await currentUser();
  if (!user) redirect("/signin");
  const { id } = await params;
  const post = await getPost(user.email, id);
  if (!post) notFound();
  const [events, thumb] = await Promise.all([listEvents(id), post.thumbnail_key ? viewUrl(post.thumbnail_key) : null]);
  const now = nowMs();
  const status = displayStatus(post, now);
  const editable = post.status === "scheduled" || post.status === "failed";
  const soon = post.status === "pending" || (post.status === "scheduled" && new Date(post.next_attempt_at).getTime() - now < 10 * 60_000);
  const tags = post.tags?.split(",").filter(Boolean) ?? [];

  return (
    <>
      <AutoRefresh active={soon} every={5000} />
      <PageHeader
        eyebrow={`${post.product_name ? `${post.product_name} · ` : ""}${post.video_name}`}
        title={post.title}
        actions={
          <>
            {post.youtube_url && <a href={post.youtube_url} target="_blank" rel="noopener noreferrer" className={BTN_PRIMARY}>Watch on YouTube ↗</a>}
            {post.youtube_url && status === "published" && <a href={analyseLink(post.youtube_url)} target="_blank" rel="noopener noreferrer" className={BTN_SECONDARY}>Analyse comments ↗</a>}
            {editable && <Link href={`/posts/${id}/edit`} className={BTN_SECONDARY}>Edit</Link>}
            {post.status === "scheduled" && status === "scheduled" && (
              <ActionButton action={publishNow.bind(null, id)} confirm="Publish this video now instead of at the scheduled time?" className={BTN_SECONDARY} pendingText="Moving…">
                Publish now
              </ActionButton>
            )}
            {post.status === "failed" && (
              <ActionButton action={retryPost.bind(null, id)} className={BTN_PRIMARY} pendingText="Queuing…">Retry now</ActionButton>
            )}
            {post.status !== "pending" && (
              <ActionButton
                action={deletePost.bind(null, id)}
                confirm={
                  post.status === "published" ? "Remove this post from Sentify? The video stays on YouTube."
                  : post.status === "uploaded" ? "Remove this post from Sentify? The video is already on YouTube and will still go live at its time unless you change it in YouTube Studio."
                  : "Cancel and delete this scheduled post?"
                }
                className={BTN_DANGER}
                pendingText="Deleting…"
              >
                {post.status === "published" || post.status === "uploaded" ? "Remove from list" : "Delete"}
              </ActionButton>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={status} />
            <span className="text-sm text-ink-2">
              {status === "published" && post.published_at && <>Published <LocalTime iso={post.published_at} mode="both" /></>}
              {status === "scheduled" && post.status === "uploaded" && <>On YouTube already. YouTube makes it public <LocalTime iso={post.scheduled_at} mode="both" /></>}
              {status === "scheduled" && post.status !== "uploaded" && <>Publishes <LocalTime iso={post.scheduled_at} mode="both" /></>}
              {status === "pending" && (post.status === "pending" ? "Uploading to YouTube now…" : post.attempts > 0 ? <>Retrying <LocalTime iso={post.next_attempt_at} mode="relative" /> (attempt {post.attempts + 1})</> : "Due now, waiting for the scheduler…")}
              {status === "failed" && <>Failed after {post.attempts} attempt{post.attempts === 1 ? "" : "s"}</>}
            </span>
          </div>
          {status === "failed" && post.last_error && (
            <p role="alert" className="mt-4 rounded-xl bg-[var(--st-failed-soft)] px-4 py-3 text-sm text-[var(--st-failed-ink)]">{post.last_error}</p>
          )}
          {post.youtube_video_id && (
            <p className="mt-4 text-sm text-ink-2">
              {post.is_demo ? "Demo upload ID" : "YouTube video ID"}: <code className="font-mono text-ink">{post.youtube_video_id}</code>
              {post.channel_title && <> · channel <strong className="text-ink">{post.channel_title}</strong></>}
              {post.is_demo === 1 && <> · simulated, not on YouTube</>}
            </p>
          )}
          {post.youtube_url && status === "published" && (
            <p className="mt-3 text-sm leading-6 text-ink-2">
              Once viewers start commenting, <a href={analyseLink(post.youtube_url)} target="_blank" rel="noopener noreferrer" className="font-medium text-accent hover:underline">analyse the comments with Sentify Analysis ↗</a>:
              AI sentiment, topics, viewer requests and a plan for promoting the video.
            </p>
          )}

          <dl className="mt-6 grid grid-cols-1 gap-x-6 gap-y-4 border-t border-line pt-5 text-sm sm:grid-cols-2">
            <div><dt className="text-ink-2">Scheduled for</dt><dd className="mt-0.5 text-ink"><LocalTime iso={post.scheduled_at} /></dd></div>
            <div><dt className="text-ink-2">Visibility</dt><dd className="mt-0.5 text-ink">{PRIVACY.find((p) => p.id === post.privacy)?.label}</dd></div>
            <div><dt className="text-ink-2">Category</dt><dd className="mt-0.5 text-ink">{CATEGORIES.find((c) => c.id === post.category_id)?.label ?? post.category_id}</dd></div>
            <div><dt className="text-ink-2">Made for kids</dt><dd className="mt-0.5 text-ink">{post.made_for_kids ? "Yes" : "No"}</dd></div>
            <div className="sm:col-span-2">
              <dt className="text-ink-2">Tags</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {tags.length ? tags.map((t) => <span key={t} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs text-ink">{t}</span>) : <span className="text-muted">None</span>}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-ink-2">Description</dt>
              <dd className="mt-1 whitespace-pre-wrap break-words text-ink">{post.description || <span className="text-muted">None</span>}</dd>
            </div>
          </dl>
        </Card>

        <div className="space-y-6">
          <Card>
            <p className="text-sm text-ink-2">Thumbnail</p>
            {thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumb} alt="Thumbnail" className="mt-2 aspect-video w-full rounded-xl bg-surface-2 object-cover" />
            ) : (
              <p className="mt-2 text-sm text-ink">YouTube picks a frame from the video</p>
            )}
            <Link href={`/videos/${post.video_id}`} className="mt-4 inline-block text-sm font-medium text-accent hover:underline">Open the video</Link>
          </Card>
          <Section title="Activity">
            <ol className="space-y-3">
              {events.map((e) => (
                <li key={e.id} className="flex gap-3 text-sm">
                  <span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: e.level === "error" ? "var(--st-failed)" : e.level === "warn" ? "var(--st-pending)" : "var(--axis)" }} />
                  <span className="min-w-0">
                    <span className="block break-words text-ink">{e.level === "warn" && <strong>Warning: </strong>}{e.level === "error" && <strong>Error: </strong>}{e.message}</span>
                    <span className="text-xs text-muted"><LocalTime iso={e.at} /></span>
                  </span>
                </li>
              ))}
            </ol>
          </Section>
        </div>
      </div>
    </>
  );
}
