"use client";
import { useActionState } from "react";
import { createProduct, updateProduct, updateVideo, type FormState } from "@/lib/actions";
import { BTN_PRIMARY, INPUT, LABEL } from "./ui";

function Result({ state }: { state: FormState }) {
  if (state?.error) return <p role="alert" className="text-sm text-bad">{state.error}</p>;
  if (state?.ok) return <p role="status" className="text-sm text-good">{state.ok}</p>;
  return null;
}

export type ProductValues = { name: string; description: string | null; category: string | null; price: string | null; keywords: string | null };

/** New product (id null) or edit an existing one. */
export function ProductForm({ id, values }: { id: string | null; values?: ProductValues }) {
  const [state, action, pending] = useActionState<FormState, FormData>(id ? updateProduct.bind(null, id) : createProduct, undefined);
  return (
    <form action={action} className="space-y-5">
      <div>
        <label htmlFor="name" className={LABEL}>Product name</label>
        <input id="name" name="name" required maxLength={200} defaultValue={values?.name} className={INPUT} placeholder="e.g. Handmade leather wallet" />
      </div>
      <div>
        <label htmlFor="description" className={LABEL}>Description</label>
        <textarea id="description" name="description" rows={4} defaultValue={values?.description ?? ""} className={INPUT} placeholder="Materials, size, colours, what makes it special… (used as the default YouTube description)" />
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="category" className={LABEL}>Category</label>
          <input id="category" name="category" maxLength={100} defaultValue={values?.category ?? ""} className={INPUT} placeholder="e.g. Accessories" />
        </div>
        <div>
          <label htmlFor="price" className={LABEL}>Price</label>
          <input id="price" name="price" maxLength={50} defaultValue={values?.price ?? ""} className={INPUT} placeholder="e.g. Rs 4,500" />
        </div>
      </div>
      <div>
        <label htmlFor="keywords" className={LABEL}>Keywords</label>
        <input id="keywords" name="keywords" maxLength={500} defaultValue={values?.keywords ?? ""} className={INPUT} placeholder="wallet, leather, handmade, gift" />
        <p className="mt-1 text-xs text-muted">Comma-separated. Used as the default YouTube tags for this product&apos;s videos.</p>
      </div>
      <div className="flex items-center gap-4">
        <button type="submit" className={BTN_PRIMARY} disabled={pending}>{pending ? "Saving…" : id ? "Save changes" : "Create product"}</button>
        <Result state={state} />
      </div>
    </form>
  );
}

export function VideoDetailsForm({ id, name, productId, products }: { id: string; name: string; productId: string | null; products: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateVideo.bind(null, id), undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="vname" className={LABEL}>Video name</label>
        <input id="vname" name="name" required maxLength={200} defaultValue={name} className={INPUT} />
      </div>
      <div>
        <label htmlFor="vproduct" className={LABEL}>Product</label>
        <select id="vproduct" name="product_id" defaultValue={productId ?? ""} className={INPUT}>
          <option value="">No product</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <div className="flex items-center gap-4">
        <button type="submit" className={BTN_PRIMARY} disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        <Result state={state} />
      </div>
    </form>
  );
}
