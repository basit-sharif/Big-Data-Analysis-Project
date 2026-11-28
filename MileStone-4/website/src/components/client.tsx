"use client";
// Small browser-only helpers.
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { relative } from "@/lib/format";

const noop = () => () => {};

/**
 * A UTC time shown in the viewer's own time zone. The server doesn't know the viewer's zone,
 * so it first renders the UTC time, then the browser swaps in the local one.
 */
export function LocalTime({ iso, mode = "full" }: { iso: string; mode?: "full" | "date" | "relative" | "both" }) {
  const local = useSyncExternalStore(
    noop,
    () => format(iso, mode),
    () => new Date(iso).toISOString().slice(0, 16).replace("T", " ") + " UTC",
  );
  return (
    <time dateTime={iso} title={new Date(iso).toUTCString()} suppressHydrationWarning>
      {local}
    </time>
  );
}

function format(iso: string, mode: "full" | "date" | "relative" | "both") {
  const d = new Date(iso);
  const full = d.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
  if (mode === "date") return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  if (mode === "relative") return relative(iso);
  if (mode === "both") return `${full} (${relative(iso)})`;
  return full;
}

/** Re-fetches the page every few seconds while something is about to change (a post is due or uploading). */
export function AutoRefresh({ every = 10_000, active }: { every?: number; active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, every);
    return () => clearInterval(t);
  }, [active, every, router]);
  return null;
}

/** A button that runs a server action, asks first if needed, and shows an error the action returns. */
export function ActionButton({
  action,
  confirm,
  className,
  children,
  pendingText,
}: {
  action: () => Promise<{ error?: string } | void | undefined | unknown>;
  confirm?: string;
  className?: string;
  children: ReactNode;
  pendingText?: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={pending}
        className={className}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            const r = await action();
            if (r && typeof r === "object" && "error" in r && typeof r.error === "string") setError(r.error);
          });
        }}
      >
        {pending ? (pendingText ?? "Working…") : children}
      </button>
      {error && (
        <span role="alert" className="max-w-xs text-xs text-bad">
          {error}
        </span>
      )}
    </span>
  );
}
