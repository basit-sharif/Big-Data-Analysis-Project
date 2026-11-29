"use client";
// Schedule (or edit) one YouTube upload: title, description, tags, thumbnail, visibility and time.
import { useActionState, useRef, useState, useSyncExternalStore } from "react";
import { savePost, type FormState } from "@/lib/actions";
import { CATEGORIES, PRIVACY } from "@/lib/constants";
import { nowMs } from "@/lib/format";
import { BTN_PRIMARY, BTN_SECONDARY, INPUT, LABEL } from "./ui";
import { uploadFile } from "./upload";

export type ThumbChoice = { value: string; url: string; label: string; disabledReason?: string };

export type PostDefaults = {
  title: string;
  description: string;
  tags: string;
  privacy: string;
  category_id: string;
  made_for_kids: boolean;
  thumbnail: string; // "none" | "image:<id>" | "upload:<key>"
  scheduled_at: string | null; // ISO
};

const noop = () => () => {};

/** "2026-11-28T15:30" in the browser's time zone, for <input type="datetime-local"> */
function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultTime() {
  const d = new Date(Date.now() + 60 * 60_000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0); // the next quarter hour, an hour from now
  return d;
}

export function PostForm({
  postId,
  videoId,
  defaults,
  thumbs,
  uploadedThumbUrl,
  demo,
}: {
  postId: string | null;
  videoId: string;
  defaults: PostDefaults;
  thumbs: ThumbChoice[];
  uploadedThumbUrl: string | null;
  demo: boolean;
}) {
  const [state, formAction, saving] = useActionState<FormState, FormData>(savePost.bind(null, postId), undefined);
  const [title, setTitle] = useState(defaults.title);
  const [tags, setTags] = useState(defaults.tags);
  const [thumb, setThumb] = useState(defaults.thumbnail);
  const [custom, setCustom] = useState<{ value: string; url: string } | null>(
    defaults.thumbnail.startsWith("upload:") && uploadedThumbUrl ? { value: defaults.thumbnail, url: uploadedThumbUrl } : null,
  );
  const [thumbBusy, setThumbBusy] = useState(false);
  const [thumbError, setThumbError] = useState<string | null>(null);
  const [mode, setMode] = useState<"later" | "now">("later");
  const [privacy, setPrivacy] = useState(defaults.privacy);
  const fileInput = useRef<HTMLInputElement>(null);

  // The time field needs the browser's time zone, so it is filled in only in the browser
  const browser = useSyncExternalStore(noop, () => true, () => false);
  const initialWhen = defaults.scheduled_at && new Date(defaults.scheduled_at).getTime() > nowMs() ? new Date(defaults.scheduled_at) : defaultTime();
  const zone = browser ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";

  const tagList = tags.split(",").map((t) => t.trim()).filter(Boolean);
  const tagChars = tagList.reduce((n, t) => n + t.length + (t.includes(" ") ? 2 : 0), 0) + Math.max(0, tagList.length - 1);

  async function uploadThumb(f: File | undefined) {
    if (!f) return;
    setThumbError(null);
    if (!["image/jpeg", "image/png"].includes(f.type)) return setThumbError("Use a JPG or PNG image.");
    if (f.size > 2 * 1024 * 1024) return setThumbError("YouTube thumbnails can be 2 MB at most.");
    setThumbBusy(true);
    try {
      const key = await uploadFile("thumbnails", f);
      const c = { value: `upload:${key}`, url: URL.createObjectURL(f) };
      setCustom(c);
      setThumb(c.value);
    } catch (e) {
      setThumbError(e instanceof Error ? e.message : String(e));
    } finally {
      setThumbBusy(false);
    }
  }

  function submit(fd: FormData) {
    // Convert the local date and time the user picked into an exact moment (UTC) for the server
    const local = String(fd.get("when_local") ?? "");
    fd.set("scheduled_at", mode === "now" ? new Date().toISOString() : local ? new Date(local).toISOString() : "");
    fd.set("thumbnail", thumb);
    return formAction(fd);
  }

  const choices: ThumbChoice[] = [{ value: "none", url: "", label: "YouTube picks a frame" }, ...thumbs, ...(custom ? [{ ...custom, label: "Your upload" }] : [])];

  return (
    <form action={submit} className="space-y-8">
      <input type="hidden" name="video_id" value={videoId} />

      <fieldset className="space-y-5">
        <legend className="mb-3 text-lg font-semibold text-ink">YouTube details</legend>
        <div>
          <div className="flex justify-between">
            <label htmlFor="title" className={LABEL}>Title</label>
            <span className={`tabular text-xs ${title.length > 100 ? "text-bad" : "text-muted"}`}>{title.length}/100</span>
          </div>
          <input id="title" name="title" required value={title} onChange={(e) => setTitle(e.target.value)} className={INPUT} placeholder="e.g. Handmade leather wallet: every angle in 30 seconds" />
        </div>
        <div>
          <label htmlFor="description" className={LABEL}>Description</label>
          <textarea id="description" name="description" rows={6} defaultValue={defaults.description} maxLength={5000} className={INPUT} placeholder="What the product is, price, where to buy, links…" />
        </div>
        <div>
          <div className="flex justify-between">
            <label htmlFor="tags" className={LABEL}>Tags</label>
            <span className={`tabular text-xs ${tagChars > 500 ? "text-bad" : "text-muted"}`}>{tagChars}/500</span>
          </div>
          <input id="tags" name="tags" value={tags} onChange={(e) => setTags(e.target.value)} className={INPUT} placeholder="wallet, leather, handmade" />
          <p className="mt-1 text-xs text-muted">Separate tags with commas.</p>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="category_id" className={LABEL}>Category</label>
            <select id="category_id" name="category_id" defaultValue={defaults.category_id} className={INPUT}>
              {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
          <div>
            <span className={LABEL}>Made for kids?</span>
            <div className="flex gap-4 py-2.5 text-sm text-ink">
              <label className="flex items-center gap-2"><input type="radio" name="made_for_kids" value="no" defaultChecked={!defaults.made_for_kids} /> No</label>
              <label className="flex items-center gap-2"><input type="radio" name="made_for_kids" value="yes" defaultChecked={defaults.made_for_kids} /> Yes</label>
            </div>
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-lg font-semibold text-ink">Thumbnail</legend>
        <p className="mb-3 text-sm text-ink-2">Use one of the product&apos;s photos or upload one (JPG or PNG, up to 2 MB, ideally 1280×720). Custom thumbnails only work on YouTube channels that are verified.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {choices.map((c) => (
            <label
              key={c.value}
              className={`relative block cursor-pointer overflow-hidden rounded-xl border-2 has-focus-visible:ring-2 has-focus-visible:ring-accent ${thumb === c.value ? "border-accent" : "border-line"} ${c.disabledReason ? "cursor-not-allowed opacity-50" : ""}`}
              title={c.disabledReason}
            >
              <input type="radio" name="thumb_choice" value={c.value} checked={thumb === c.value} disabled={Boolean(c.disabledReason)} onChange={() => setThumb(c.value)} className="sr-only" />
              {c.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.url} alt="" className="aspect-video w-full bg-surface-2 object-cover" />
              ) : (
                <div className="flex aspect-video items-center justify-center bg-surface-2 text-2xl text-muted" aria-hidden>▶</div>
              )}
              <span className="block truncate px-2 py-1.5 text-xs text-ink-2">{c.disabledReason ? `${c.label} (${c.disabledReason})` : c.label}</span>
            </label>
          ))}
          <button type="button" onClick={() => fileInput.current?.click()} disabled={thumbBusy} className="flex aspect-video flex-col items-center justify-center rounded-xl border-2 border-dashed border-line text-sm text-ink-2 hover:bg-surface-2">
            {thumbBusy ? "Uploading…" : "+ Upload"}
          </button>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(e) => uploadThumb(e.target.files?.[0])} />
        </div>
        {thumbError && <p role="alert" className="mt-2 text-sm text-bad">{thumbError}</p>}
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-lg font-semibold text-ink">Visibility</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {PRIVACY.map((p) => (
            <label key={p.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface p-3.5 has-checked:border-accent has-checked:bg-accent-soft">
              <input type="radio" name="privacy" value={p.id} checked={privacy === p.id} onChange={() => setPrivacy(p.id)} className="mt-1" />
              <span>
                <span className="block text-sm font-medium text-ink">{p.label}</span>
                <span className="block text-xs text-ink-2">{p.note}</span>
              </span>
            </label>
          ))}
        </div>
        {!demo && (
          <p className="mt-2 text-xs leading-5 text-muted">
            Note: until a Google Cloud project passes YouTube&apos;s API audit, YouTube keeps every API upload private, whatever you pick here.
          </p>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-lg font-semibold text-ink">When</legend>
        <div className="flex flex-wrap gap-3">
          <label className="flex cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-2 text-sm text-ink has-checked:border-accent has-checked:bg-accent-soft">
            <input type="radio" name="mode" checked={mode === "later"} onChange={() => setMode("later")} /> Schedule
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-2 text-sm text-ink has-checked:border-accent has-checked:bg-accent-soft">
            <input type="radio" name="mode" checked={mode === "now"} onChange={() => setMode("now")} /> Publish now
          </label>
        </div>
        {mode === "later" && (
          <div className="mt-4 max-w-xs">
            <label htmlFor="when_local" className={LABEL}>Date and time</label>
            {browser ? (
              <input id="when_local" name="when_local" type="datetime-local" required defaultValue={toLocalInput(initialWhen)} min={toLocalInput(new Date())} className={INPUT} />
            ) : (
              <div className={`${INPUT} h-[42px]`} />
            )}
            <p className="mt-1 text-xs text-muted">Your time zone{zone ? `: ${zone}` : ""}</p>
            <p className="mt-3 text-sm leading-6 text-ink-2">
              {privacy === "public"
                ? "Sentify uploads it to YouTube straight away as private, and YouTube itself makes it public at exactly this time."
                : "YouTube can only schedule public videos, so unlisted and private ones are uploaded at this time (allow a few minutes)."}
            </p>
          </div>
        )}
        {mode === "now" && <p className="mt-3 text-sm text-ink-2">The scheduler uploads it on its next check, usually within a few minutes.</p>}
      </fieldset>

      {state?.error && <p role="alert" className="rounded-xl bg-[var(--st-failed-soft)] px-4 py-3 text-sm text-[var(--st-failed-ink)]">{state.error}</p>}

      <div className="flex flex-wrap gap-3">
        <button type="submit" className={BTN_PRIMARY} disabled={saving || thumbBusy}>
          {saving ? "Saving…" : postId ? "Save changes" : mode === "now" ? "Publish now" : "Schedule"}
        </button>
        <button type="button" className={BTN_SECONDARY} onClick={() => history.back()}>Cancel</button>
      </div>
    </form>
  );
}
