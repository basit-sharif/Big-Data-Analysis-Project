import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { ActionButton, LocalTime } from "@/components/client";
import { VideoDetailsForm } from "@/components/forms";
import { PostList } from "@/components/post-list";
import { BTN_DANGER, BTN_SECONDARY, ButtonLink, Card, Notice, PageHeader, Section } from "@/components/ui";
import { deleteVideo } from "@/lib/actions";
import { getVideo, listPosts, listProducts } from "@/lib/data";
import { bytes } from "@/lib/format";
import { STORAGE_LABEL, viewUrl } from "@/lib/storage";

export const metadata: Metadata = { title: "Video" };

export default async function VideoPage({ params, searchParams }: PageProps<"/videos/[id]">) {
  const user = await currentUser();
  if (!user) redirect("/signin");
  const { id } = await params;
  const video = await getVideo(user.email, id);
  if (!video) notFound();
  const [posts, products, src, download] = await Promise.all([
    listPosts(user.email, { videoId: id }),
    listProducts(user.email),
    viewUrl(video.storage_key),
    viewUrl(video.storage_key, video.file_name),
  ]);
  const sp = await searchParams;

  return (
    <>
      <PageHeader
        eyebrow={video.product_name ? `Video · ${video.product_name}` : "Video"}
        title={video.name}
        actions={<ButtonLink href={`/videos/${id}/schedule`}>Schedule on YouTube</ButtonLink>}
      />
      {sp.uploaded && <div className="mb-6"><Notice tone="good">Uploaded to {STORAGE_LABEL}. Preview it below, then schedule it for YouTube.</Notice></div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <video src={src} controls preload="metadata" playsInline className="aspect-video w-full rounded-2xl bg-black" />
          <p className="mt-2 text-xs text-muted">
            {video.file_name} · {bytes(video.size_bytes)} · uploaded <LocalTime iso={video.created_at} />
          </p>
        </div>
        <Card>
          <VideoDetailsForm id={id} name={video.name} productId={video.product_id} products={products.map((p) => ({ id: p.id, name: p.name }))} />
          <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
            <a href={download} className={BTN_SECONDARY}>Download</a>
            {video.product_id && <Link href={`/products/${video.product_id}`} className={BTN_SECONDARY}>Open product</Link>}
            <ActionButton
              action={deleteVideo.bind(null, id)}
              confirm={`Delete “${video.name}”? Its scheduled posts are cancelled too. Videos already on YouTube stay there.`}
              className={BTN_DANGER}
              pendingText="Deleting…"
            >
              Delete
            </ActionButton>
          </div>
        </Card>
      </div>

      <Section title="YouTube posts" intro="Each time this video is scheduled. A video can be scheduled more than once.">
        <PostList posts={posts} showVideo={false} empty="Not scheduled yet. Choose “Schedule on YouTube” above." />
      </Section>
    </>
  );
}
