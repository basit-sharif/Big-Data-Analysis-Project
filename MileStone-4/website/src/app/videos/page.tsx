import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { LocalTime } from "@/components/client";
import { ButtonLink, Empty, PageHeader } from "@/components/ui";
import { listVideos } from "@/lib/data";
import { bytes } from "@/lib/format";
import { viewUrl } from "@/lib/storage";

export const metadata: Metadata = { title: "Videos" };

export default async function VideosPage() {
  const user = await currentUser();
  if (!user) redirect("/signin");
  const videos = await listVideos(user.email);
  const urls = await Promise.all(videos.map((v) => viewUrl(v.storage_key)));
  return (
    <>
      <PageHeader title="Videos" actions={<ButtonLink href="/videos/new">Upload video</ButtonLink>}>
        Finished product videos, made with any video tool. Open one to preview it and schedule it for YouTube.
      </PageHeader>
      {videos.length === 0 ? (
        <Empty title="No videos yet" action={<ButtonLink href="/videos/new">Upload your first video</ButtonLink>}>
          Make a video from your product photos with any tool (CapCut, Canva, an AI video generator…), then upload the finished file here.
        </Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((v, i) => (
            <li key={v.id} className="relative overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_1px_2px_var(--ring)] hover:border-accent">
              {/* preload="metadata" shows the first frame without downloading the whole file */}
              <video src={`${urls[i]}#t=0.5`} preload="metadata" muted playsInline className="aspect-video w-full bg-black object-contain" />
              <div className="p-4">
                <Link href={`/videos/${v.id}`} className="block truncate font-medium text-ink after:absolute after:inset-0">{v.name}</Link>
                <p className="mt-0.5 truncate text-sm text-ink-2">{v.product_name ?? "No product"}</p>
                <p className="mt-2 text-xs text-muted">
                  {bytes(v.size_bytes)} · <LocalTime iso={v.created_at} mode="date" /> ·{" "}
                  {v.post_count === 0 ? "Not scheduled" : `${v.published_count} of ${v.post_count} published`}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
