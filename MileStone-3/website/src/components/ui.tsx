import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <header className="mb-8 max-w-3xl">
      <p className="text-sm font-medium text-accent">{eyebrow}</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{title}</h1>
      {children && <div className="mt-3 text-base leading-7 text-ink-2">{children}</div>}
    </header>
  );
}

export function Section({ title, children, intro }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-12 first:mt-0">
      <h2 className="text-xl font-semibold tracking-tight text-ink">{title}</h2>
      {intro && <p className="mt-1.5 max-w-3xl text-sm leading-6 text-ink-2">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_var(--ring)] ${className}`}>{children}</div>
  );
}

export function StatTile({ label, value, note, delta }: { label: string; value: string; note?: string; delta?: { text: string; good: boolean } }) {
  return (
    <Card>
      <p className="text-sm text-ink-2">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">{value}</p>
      {delta && (
        <p className={`mt-1 text-sm font-medium ${delta.good ? "text-good" : "text-bad"}`}>
          <span aria-hidden>{delta.good ? "▲ " : "▼ "}</span>
          {delta.text}
        </p>
      )}
      {note && <p className="mt-1 text-xs leading-5 text-muted">{note}</p>}
    </Card>
  );
}

export function Grid({ children, cols = 4 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  const c = { 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[cols];
  return <div className={`grid grid-cols-1 gap-4 ${c}`}>{children}</div>;
}

export function Swatch({ color, shape = "rect" }: { color: string; shape?: "rect" | "line" | "dot" }) {
  const cls = { rect: "h-2.5 w-2.5 rounded-[3px]", line: "h-0.5 w-3.5 rounded-full", dot: "h-2.5 w-2.5 rounded-full" }[shape];
  return <span aria-hidden className={`inline-block shrink-0 ${cls}`} style={{ background: color }} />;
}

export function Legend({ items, shape = "rect" }: { items: { label: string; color: string }[]; shape?: "rect" | "line" | "dot" }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-2">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <Swatch color={i.color} shape={shape} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export function Callout({ children, href, cta }: { children: ReactNode; href?: string; cta?: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-accent-soft p-5 text-sm leading-6 text-ink sm:flex-row sm:items-center sm:justify-between">
      <div>{children}</div>
      {href && (
        <Link href={href} className="shrink-0 rounded-full bg-accent px-4 py-2 text-center text-sm font-medium text-on-accent hover:opacity-90">
          {cta ?? "Open"}
        </Link>
      )}
    </div>
  );
}
