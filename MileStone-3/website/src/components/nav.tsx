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

type Theme = "system" | "light" | "dark";

// The theme lives on <html data-theme>, set before paint by the script in layout.tsx.
const themeListeners = new Set<() => void>();
function subscribeTheme(cb: () => void) {
  themeListeners.add(cb);
  return () => themeListeners.delete(cb);
}
function readTheme(): Theme {
  const t = document.documentElement.getAttribute("data-theme");
  return t === "light" || t === "dark" ? t : "system";
}

function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "system" as Theme);
  function choose(t: Theme) {
    try {
      if (t === "system") localStorage.removeItem("theme");
      else localStorage.setItem("theme", t);
    } catch {}
    if (t === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", t);
    themeListeners.forEach((l) => l());
  }
  const next: Record<Theme, Theme> = { system: "light", light: "dark", dark: "system" };
  const icon = { system: "◐", light: "☀", dark: "☾" }[theme];
  return (
    <button
      onClick={() => choose(next[theme])}
      className="shrink-0 rounded-full border border-line px-2.5 py-1.5 text-sm text-ink-2 hover:text-ink"
      aria-label={`Theme: ${theme}. Click to change.`}
      title={`Theme: ${theme}`}
    >
      <span aria-hidden>{icon}</span>
    </button>
  );
}
