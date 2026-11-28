"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { addVideo } from "@/lib/actions";
import { bytes } from "@/lib/format";
import { BTN_PRIMARY, BTN_SECONDARY, INPUT, LABEL } from "./ui";
import { guessType, uploadFile } from "./upload";

/** Upload one finished video (made with any external tool) and link it to a product. */
export function VideoUploader({
  products,
  productId,
  limitLabel,
  maxBytes,
  types,
}: {
  products: { id: string; name: string }[];
  productId?: string;
  limitLabel: string;
  maxBytes: number;
  types: string[];
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [product, setProduct] = useState(productId ?? "");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  function pick(f: File | undefined) {
    if (!f) return;
    setError(null);
    const type = f.type || guessType(f.name);
    if (!types.includes(type)) return setError(`That file type isn't supported. Use ${limitLabel}.`);
    if (f.size > maxBytes) return setError(`That file is ${bytes(f.size)}. Use ${limitLabel}.`);
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(URL.createObjectURL(f));
    if (!name) setName(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 200));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setError("Choose a video file first.");
    setError(null);
    setProgress(0);
    try {
      const key = await uploadFile("videos", file, setProgress);
      const r = await addVideo({ key, fileName: file.name, contentType: file.type || guessType(file.name), name, productId: product || null });
      if ("error" in r) throw new Error(r.error);
      router.push(`/videos/${r.id}?uploaded=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setProgress(null);
    }
  }

  const busy = progress !== null;
  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          pick(e.dataTransfer.files[0]);
        }}
        className={`flex min-h-64 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed text-center ${drag ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}
      >
        {preview ? (
          <video src={preview} controls muted className="max-h-96 w-full bg-black" />
        ) : (
          <div className="px-6 py-10">
            <p className="font-medium text-ink">Drop your product video here</p>
            <p className="mt-1 text-sm text-ink-2">{limitLabel}</p>
          </div>
        )}
        <div className="p-4">
          <button type="button" className={BTN_SECONDARY} onClick={() => input.current?.click()} disabled={busy}>
            {file ? "Choose a different file" : "Choose video"}
          </button>
          {file && <p className="mt-2 text-xs text-ink-2">{file.name} · {bytes(file.size)}</p>}
        </div>
        <input ref={input} type="file" accept={types.join(",")} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </div>

      <div className="space-y-5">
        <div>
          <label htmlFor="name" className={LABEL}>Video name</label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} className={INPUT} placeholder="e.g. Leather wallet, 360° spin" disabled={busy} />
          <p className="mt-1 text-xs text-muted">For your library only. You set the YouTube title when you schedule it.</p>
        </div>
        <div>
          <label htmlFor="product" className={LABEL}>Product</label>
          <select id="product" value={product} onChange={(e) => setProduct(e.target.value)} className={INPUT} disabled={busy}>
            <option value="">No product</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        {busy && (
          <div>
            <div className="flex justify-between text-sm text-ink-2">
              <span>{progress < 1 ? "Uploading…" : "Saving…"}</span>
              <span className="tabular">{Math.round(progress * 100)}%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-accent transition-[width]" style={{ width: `${progress * 100}%` }} />
            </div>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
        <button type="submit" className={BTN_PRIMARY} disabled={busy || !file}>
          {busy ? "Uploading…" : "Upload video"}
        </button>
      </div>
    </form>
  );
}
