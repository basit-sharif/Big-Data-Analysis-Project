"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { SentifyMark } from "./sentify-mark";

const LINKS = [
  { href: "/", label: "Analyse" },
  { href: "/history", label: "History" },
  { href: "/project", label: "Overview" },
  { href: "/content", label: "YouTube study" },
  { href: "/ads", label: "Ads" },
  { href: "/big-data", label: "Big Data" },
  { href: "/optimizer", label: "Optimizer" },
];

export function Nav({ user, signedIn }: { user?: ReactNode; signedIn: boolean }) {
  const path = usePathname();
  if (path === "/signin") return null;
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-page/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
        <Link href={signedIn ? "/" : "/signin"} className="flex shrink-0 items-center gap-2 font-semibold text-ink">
          <SentifyMark />
          <span className={`text-xl tracking-tight ${signedIn ? "hidden lg:inline" : ""}`}>Sentify</span>
        </Link>
        <nav aria-label="Main" className="-mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1 text-sm">
          {signedIn && LINKS.map((l) => {
            const active = l.href === "/" ? path === "/" || path.startsWith("/analyses") : path.startsWith(l.href);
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
        </nav>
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
        <SentifyMark />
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
