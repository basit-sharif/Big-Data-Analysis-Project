import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { ActionButton } from "@/components/client";
import { ProductForm } from "@/components/forms";
import { ImageUploader } from "@/components/image-uploader";
import { BTN_DANGER, ButtonLink, Card, PageHeader, Section } from "@/components/ui";
import { deleteImage, deleteProduct } from "@/lib/actions";
import { getProduct, listImages, listVideos } from "@/lib/data";
import { bytes } from "@/lib/format";
import { LIMITS, viewUrl } from "@/lib/storage";

export const metadata: Metadata = { title: "Product" };

export default async function ProductPage({ params }: PageProps<"/products/[id]">) {
  const user = await currentUser();
  if (!user) redirect("/signin");
  const { id } = await params;
  const product = await getProduct(user.email, id);
  if (!product) notFound();
  const [images, videos] = await Promise.all([listImages(user.email, id), listVideos(user.email, id)]);
  const [urls, downloads, videoUrls] = await Promise.all([
    Promise.all(images.map((i) => viewUrl(i.storage_key))),
    Promise.all(images.map((i) => viewUrl(i.storage_key, i.file_name))),
    Promise.all(videos.map((v) => viewUrl(v.storage_key))),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Product"
        title={product.name}
        actions={
          <>
            <ButtonLink href={`/videos/new?product=${id}`}>Upload a video</ButtonLink>
            <ActionButton
              action={deleteProduct.bind(null, id)}
              confirm={`Delete “${product.name}” and its ${images.length} photos? Its videos are kept (without a product).`}
              className={BTN_DANGER}
              pendingText="Deleting…"
            >
              Delete
            </ActionButton>
          </>
        }
      />

      <Section
        title="Photos"
        intro="Upload the product from different angles. Download them into your video tool (CapCut, Canva, an AI video generator…) to make the promo video, then upload the finished video here."
      >
        {images.length > 0 && (
          <ul className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {images.map((img, i) => (
              <li key={img.id} className="overflow-hidden rounded-xl border border-line bg-surface">
                <a href={urls[i]} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={urls[i]} alt={img.angle ? `${product.name}, ${img.angle}` : product.name} className="aspect-square w-full bg-surface-2 object-cover" />
                </a>
                <div className="p-2.5">
                  <p className="truncate text-sm font-medium text-ink">{img.angle || "Photo"}</p>
                  <p className="truncate text-xs text-muted" title={img.file_name}>{bytes(img.size_bytes)}</p>
                  <div className="mt-1.5 flex gap-3 text-xs">
                    <a href={downloads[i]} className="text-accent hover:underline">Download</a>
                    <ActionButton action={deleteImage.bind(null, img.id)} confirm="Delete this photo?" className="text-bad hover:underline" pendingText="…">
                      Delete
                    </ActionButton>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <ImageUploader productId={id} existing={images.length} limitLabel={LIMITS.images.label} maxBytes={LIMITS.images.maxBytes} />
      </Section>

      <Section title="Videos" actions={<ButtonLink href={`/videos/new?product=${id}`} variant="secondary">Upload a video</ButtonLink>}>
        {videos.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line bg-surface px-5 py-6 text-sm text-ink-2">No videos for this product yet.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((v, i) => (
              <li key={v.id} className="relative overflow-hidden rounded-2xl border border-line bg-surface hover:border-accent">
                <video src={`${videoUrls[i]}#t=0.5`} preload="metadata" muted playsInline className="aspect-video w-full bg-black object-contain" />
                <div className="p-3.5">
                  <a href={`/videos/${v.id}`} className="block truncate font-medium text-ink after:absolute after:inset-0">{v.name}</a>
                  <p className="mt-0.5 text-xs text-ink-2">{v.post_count === 0 ? "Not scheduled" : `${v.published_count} of ${v.post_count} published`}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Details">
        <Card className="max-w-2xl">
          <ProductForm id={id} values={product} />
        </Card>
      </Section>
    </>
  );
}
