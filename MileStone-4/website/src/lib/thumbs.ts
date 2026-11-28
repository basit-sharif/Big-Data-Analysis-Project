import "server-only";
import type { ThumbChoice } from "@/components/post-form";
import { listImages } from "./data";
import { LIMITS, viewUrl } from "./storage";

/** A product's photos as thumbnail choices; ones YouTube won't accept are shown but disabled. */
export async function thumbChoices(owner: string, productId: string | null): Promise<ThumbChoice[]> {
  if (!productId) return [];
  const images = await listImages(owner, productId);
  return Promise.all(
    images.map(async (img) => ({
      value: `image:${img.id}`,
      url: await viewUrl(img.storage_key),
      label: img.angle || img.file_name,
      disabledReason: !LIMITS.thumbnails.types.includes(img.content_type) ? "not JPG/PNG" : img.size_bytes > LIMITS.thumbnails.maxBytes ? "over 2 MB" : undefined,
    })),
  );
}
