import Link from "next/link";
import type { ReactNode } from "react";
import { STATUS_LABEL } from "@/lib/constants";
import type { PostStatus } from "@/lib/data";

export function PageHeader({ eyebrow, title, children, actions }: { eyebrow?: string; title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-3xl min-w-0">
        {eyebrow && <p className="text-sm font-medium text-accent">{eyebrow}</p>}
        <h1 className="mt-1 text-3xl font-semibold tracking-tight break-words text-ink sm:text-4xl">{title}</h1>
        {children && <div className="mt-3 text-base leading-7 text-ink-2">{children}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Section({ title, children, intro, actions }: { title: string; intro?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="mt-10 first:mt-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink">{title}</h2>
          {intro && <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-2">{intro}</p>}
        </div>
        {actions}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_var(--ring)] ${className}`}>{children}</div>;
}

export function StatTile({ label, value, note, href, tone }: { label: string; value: string; note?: string; href?: string; tone?: PostStatus }) {
  const body = (
    <>
      <p className="flex items-center gap-2 text-sm text-ink-2">
        {tone && <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: `var(--st-${tone})` }} />}
        {label}
      </p>
      <p className="tabular mt-1.5 text-3xl font-semibold tracking-tight text-ink">{value}</p>
      {note && <p className="mt-1 text-xs leading-5 text-muted">{note}</p>}
    </>
  );
  const cls = "block rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_var(--ring)]";
  return href ? <Link href={href} className={`${cls} hover:border-accent`}>{body}</Link> : <div className={cls}>{body}</div>;
}

const STATUS_ICON: Record<PostStatus, string> = { scheduled: "◷", pending: "↻", published: "✓", failed: "!" };

/** Colour + icon + word, so the status never depends on colour alone. */
export function StatusBadge({ status }: { status: PostStatus }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{ background: `var(--st-${status}-soft)`, color: `var(--st-${status}-ink)` }}
    >
      <span aria-hidden>{STATUS_ICON[status]}</span>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function ButtonLink({ href, children, variant = "primary" }: { href: string; children: ReactNode; variant?: "primary" | "secondary" }) {
  return (
    <Link href={href} className={variant === "primary" ? BTN_PRIMARY : BTN_SECONDARY}>
      {children}
    </Link>
  );
}

export const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";
export const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50";
export const BTN_DANGER =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium text-bad hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50";
export const INPUT =
  "w-full rounded-xl border border-line bg-page px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30";
export const LABEL = "mb-1.5 block text-sm font-medium text-ink";

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center">
      <p className="font-medium text-ink">{title}</p>
      {children && <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-ink-2">{children}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "good" | "bad"; children: ReactNode }) {
  const style = {
    info: "bg-accent-soft text-on-accent-soft",
    good: "bg-[var(--st-published-soft)] text-[var(--st-published-ink)]",
    bad: "bg-[var(--st-failed-soft)] text-[var(--st-failed-ink)]",
  }[tone];
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm leading-6 ${style}`}>
      {children}
    </div>
  );
}
