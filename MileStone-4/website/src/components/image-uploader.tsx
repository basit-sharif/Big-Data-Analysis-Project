"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { addImages } from "@/lib/actions";
import { ANGLES } from "@/lib/constants";
import { bytes } from "@/lib/format";
import { BTN_PRIMARY, BTN_SECONDARY, INPUT } from "./ui";
import { guessType, uploadFile } from "./upload";

type Item = { file: File; angle: string; progress: number; preview: string };

/** Pick or drop several product photos, label each angle, and upload them together. */
export function ImageUploader({ productId, existing, limitLabel, maxBytes }: { productId: string; existing: number; limitLabel: string; maxBytes: number }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  function add(files: FileList | null) {
    if (!files) return;
    setError(null);
    const ok: Item[] = [];
    const bad: string[] = [];
    for (const f of Array.from(files)) {
      const type = f.type || guessType(f.name);
      if (!["image/jpeg", "image/png", "image/webp"].includes(type) || f.size > maxBytes) bad.push(f.name);
      else ok.push({ file: f, angle: "", progress: 0, preview: URL.createObjectURL(f) });
    }
    setItems((prev) => {
      const next = [...prev, ...ok];
      // Suggest angles in order: front, back, left, right, ...
      return next.map((it, i) => ({ ...it, angle: it.angle || ANGLES[(existing + i) % ANGLES.length] }));
    });
    if (bad.length) setError(`Skipped ${bad.join(", ")}: use ${limitLabel}.`);
  }

  async function upload() {
    setBusy(true);
    setError(null);
    try {
      // Kept in the order the photos were picked, even though two upload at once and finish in any order
      const done: { key: string; fileName: string; contentType: string; angle: string }[] = new Array(items.length);
      // Two at a time: quick, without flooding a slow connection
      let next = 0;
      const workers = Array.from({ length: Math.min(2, items.length) }, async () => {
        while (next < items.length) {
          const i = next++;
          const it = items[i];
          const key = await uploadFile("images", it.file, (f) => setItems((prev) => prev.map((p, j) => (j === i ? { ...p, progress: f } : p))));
          done[i] = { key, fileName: it.file.name, contentType: it.file.type || guessType(it.file.name), angle: it.angle };
        }
      });
      await Promise.all(workers);
      const r = await addImages(productId, done);
      if (r?.error) throw new Error(r.error);
      items.forEach((it) => URL.revokeObjectURL(it.preview));
      setItems([]);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          add(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center ${drag ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}
      >
        <p className="font-medium text-ink">Drop product photos here</p>
        <p className="mt-1 text-sm text-ink-2">Front, back, sides, close-ups. {limitLabel}.</p>
        <button type="button" className={`${BTN_SECONDARY} mt-4`} onClick={() => input.current?.click()} disabled={busy}>
          Choose photos
        </button>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {items.length > 0 && (
        <div className="mt-4">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((it, i) => (
              <li key={it.preview} className="overflow-hidden rounded-xl border border-line bg-surface">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of a file not uploaded yet */}
                <img src={it.preview} alt="" className="aspect-square w-full object-cover" />
                <div className="space-y-2 p-2.5">
                  <p className="truncate text-xs text-ink-2" title={it.file.name}>{it.file.name} · {bytes(it.file.size)}</p>
                  <label className="sr-only" htmlFor={`angle-${i}`}>Angle</label>
                  <input
                    id={`angle-${i}`}
                    list="angles"
                    value={it.angle}
                    disabled={busy}
                    onChange={(e) => setItems((prev) => prev.map((p, j) => (j === i ? { ...p, angle: e.target.value } : p)))}
                    className={`${INPUT} py-1.5 text-xs`}
                    placeholder="Angle"
                  />
                  {busy ? (
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(it.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
                      <div className="h-full bg-accent transition-[width]" style={{ width: `${it.progress * 100}%` }} />
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="text-xs text-bad hover:underline"
                      onClick={() => {
                        URL.revokeObjectURL(it.preview);
                        setItems((prev) => prev.filter((_, j) => j !== i));
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <datalist id="angles">{ANGLES.map((a) => <option key={a} value={a} />)}</datalist>
          <button type="button" className={`${BTN_PRIMARY} mt-4`} onClick={upload} disabled={busy}>
            {busy ? "Uploading…" : `Upload ${items.length} photo${items.length === 1 ? "" : "s"}`}
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-bad">{error}</p>}
    </div>
  );
}
