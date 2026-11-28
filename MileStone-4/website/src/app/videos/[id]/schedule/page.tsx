import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { PostForm } from "@/components/post-form";
import { Notice, PageHeader } from "@/components/ui";
import { getAccount, getProduct, getVideo } from "@/lib/data";
import { viewUrl } from "@/lib/storage";
import { thumbChoices } from "@/lib/thumbs";

export const metadata: Metadata = { title: "Schedule" };

export default async function SchedulePage({ params }: PageProps<"/videos/[id]/schedule">) {
  const user = await currentUser();
  if (!user) redirect("/signin");
  const { id } = await params;
  const video = await getVideo(user.email, id);
  if (!video) notFound();
  const [account, product, thumbs, src] = await Promise.all([
    getAccount(user.email),
    video.product_id ? getProduct(user.email, video.product_id) : null,
    thumbChoices(user.email, video.product_id),
    viewUrl(video.storage_key),
  ]);

  // Start from the product's details, so most fields are already filled in
  const description = product
    ? [product.description, product.price ? `Price: ${product.price}` : null].filter(Boolean).join("\n\n")
    : "";
  return (
    <>
      <PageHeader eyebrow={`Schedule · ${video.name}`} title="Schedule on YouTube">
        Fill in how it should look on YouTube and when it should go live.
      </PageHeader>
      {!account ? (
        <Notice>
          Connect a YouTube channel first. <Link href="/channel" className="font-medium underline">Go to Channel</Link>
        </Notice>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
          <PostForm
            postId={null}
            videoId={id}
            demo={account.is_demo === 1}
            thumbs={thumbs}
            uploadedThumbUrl={null}
            defaults={{
              title: (product?.name ?? video.name).slice(0, 100),
              description,
              tags: product?.keywords ?? "",
              privacy: "public",
              category_id: "22",
              made_for_kids: false,
              thumbnail: "none",
              scheduled_at: null,
            }}
          />
          <aside className="order-first lg:order-none">
            <div className="lg:sticky lg:top-24">
              <video src={src} controls preload="metadata" playsInline className="aspect-video w-full rounded-2xl bg-black" />
              <p className="mt-2 text-sm text-ink-2">
                Publishing to <strong className="text-ink">{account.channel_title}</strong>
                {account.is_demo ? " (demo: nothing reaches YouTube)" : ""}
              </p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
