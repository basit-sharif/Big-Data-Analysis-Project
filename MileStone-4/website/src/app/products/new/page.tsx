import type { Metadata } from "next";
import { ProductForm } from "@/components/forms";
import { Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "New product" };

export default function NewProductPage() {
  return (
    <>
      <PageHeader eyebrow="Products" title="New product">
        Start with the details. You can add photos on the next page.
      </PageHeader>
      <Card className="max-w-2xl">
        <ProductForm id={null} />
      </Card>
    </>
  );
}
