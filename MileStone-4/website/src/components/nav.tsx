"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { ANALYSER_URL } from "@/lib/constants";
import { Mark } from "./mark";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/products", label: "Products" },
  { href: "/videos", label: "Videos" },
  { href: "/posts", label: "Schedule" },
  { href: "/channel", label: "Channel" },
];

export function Nav({ user, signedIn }: { user?: ReactNode; signedIn: boolean }) {
  const path = usePathname();
  if (path === "/signin") return null;
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-page/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-6">
        <Link href={signedIn ? "/" : "/signin"} className="flex shrink-0 items-center gap-2 font-semibold text-ink">
          <Mark />
          <span className={`text-xl tracking-tight ${signedIn ? "sm:hidden lg:inline" : ""}`}>Sentify</span>
        </Link>
        <nav aria-label="Main" className="-mx-1 order-last flex w-full min-w-0 gap-1 overflow-x-auto px-1 text-sm sm:order-none sm:w-auto sm:flex-1">
          {signedIn && LINKS.map((l) => {
            const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 ${active ? "bg-accent-soft font-medium text-on-accent-soft" : "text-ink-2 hover:bg-surface-2 hover:text-ink"}`}
              >
                {l.label}
              </Link>
            );
          })}
          {signedIn && (
            <a
              href={ANALYSER_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="Sentify Analysis: AI comment insights and a promotion plan for any YouTube video (opens in a new tab)"
              className="whitespace-nowrap rounded-full px-3.5 py-1.5 text-ink-2 hover:bg-surface-2 hover:text-ink"
            >
              Analyse a video <span aria-hidden>↗</span>
            </a>
          )}
        </nav>
        <span className="ml-auto sm:hidden" />
        <ThemeToggle />
        {user}
      </div>
    </header>
  );
}

/** Same-height placeholder while the current URL is resolved (dynamic pages). */
export function NavFallback() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-page/85 backdrop-blur">
      <div className="mx-auto flex h-[57px] max-w-6xl items-center gap-2 px-4 font-semibold text-ink sm:px-6">
        <Mark />
          <span className="hidden text-xl tracking-tight lg:inline">Sentify</span>
      </div>
    </header>
  );
}

type Mode = "light" | "dark";

// The theme lives on <html data-theme>, set before paint by the script in layout.tsx.
// With no saved choice, the page follows the computer's setting.
const themeListeners = new Set<() => void>();
function subscribeTheme(cb: () => void) {
  themeListeners.add(cb);
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", cb); // the computer switched light/dark while the page is open
  return () => {
    themeListeners.delete(cb);
    media.removeEventListener("change", cb);
  };
}
/** The mode the page is showing right now: the saved choice, or else the computer's setting. */
function readMode(): Mode {
  const t = document.documentElement.getAttribute("data-theme");
  if (t === "light" || t === "dark") return t;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** One click = switch between light and dark (and remember it). */
function ThemeToggle() {
  const mode = useSyncExternalStore(subscribeTheme, readMode, () => "light" as Mode);
  const next: Mode = mode === "dark" ? "light" : "dark";
  function toggle() {
    try {
      localStorage.setItem("theme", next);
    } catch {}
    document.documentElement.setAttribute("data-theme", next);
    themeListeners.forEach((l) => l());
  }
  return (
    <button
      onClick={toggle}
      className="shrink-0 rounded-full border border-line px-2.5 py-1.5 text-sm text-ink-2 hover:text-ink"
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      suppressHydrationWarning
    >
      <span aria-hidden>{mode === "dark" ? "☾" : "☀"}</span>
    </button>
  );
}
