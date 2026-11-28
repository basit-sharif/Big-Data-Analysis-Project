import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { ButtonLink, Empty, PageHeader } from "@/components/ui";
import { listProducts } from "@/lib/data";
import { plural } from "@/lib/format";
import { viewUrl } from "@/lib/storage";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage() {
  const user = await currentUser();
  if (!user) redirect("/signin");
  const products = await listProducts(user.email);
  const covers = await Promise.all(products.map((p) => (p.cover_key ? viewUrl(p.cover_key) : null)));
  return (
    <>
      <PageHeader title="Products" actions={<ButtonLink href="/products/new">New product</ButtonLink>}>
        Each product keeps its details, photos from every angle, and the videos made from them.
      </PageHeader>
      {products.length === 0 ? (
        <Empty title="No products yet" action={<ButtonLink href="/products/new">Add your first product</ButtonLink>}>
          Add a product, upload its photos from different angles, then use them in any video tool to make a promo video.
        </Empty>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p, i) => (
            <li key={p.id} className="relative overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_1px_2px_var(--ring)] hover:border-accent">
              {covers[i] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={covers[i]!} alt="" className="aspect-square w-full bg-surface-2 object-cover" />
              ) : (
                <div className="flex aspect-square items-center justify-center bg-surface-2 text-sm text-muted">No photos</div>
              )}
              <div className="p-3.5">
                <Link href={`/products/${p.id}`} className="block truncate font-medium text-ink after:absolute after:inset-0">{p.name}</Link>
                <p className="mt-0.5 text-xs text-ink-2">{plural(p.image_count, "photo")} · {plural(p.video_count, "video")}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
