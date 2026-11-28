import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { PageHeader } from "@/components/ui";
import { VideoUploader } from "@/components/video-uploader";
import { listProducts } from "@/lib/data";
import { LIMITS, STORAGE_LABEL } from "@/lib/storage";

export const metadata: Metadata = { title: "Upload video" };

export default async function NewVideoPage({ searchParams }: PageProps<"/videos/new">) {
  const user = await currentUser();
  if (!user) redirect("/signin");
  const products = await listProducts(user.email);
  const sp = await searchParams;
  const productId = typeof sp.product === "string" && products.some((p) => p.id === sp.product) ? sp.product : undefined;
  return (
    <>
      <PageHeader eyebrow="Videos" title="Upload a video">
        Upload the finished video you made with any video tool. It is stored in {STORAGE_LABEL} until you publish it.
      </PageHeader>
      <VideoUploader
        products={products.map((p) => ({ id: p.id, name: p.name }))}
        productId={productId}
        limitLabel={LIMITS.videos.label}
        maxBytes={LIMITS.videos.maxBytes}
        types={LIMITS.videos.types}
      />
    </>
  );
}
