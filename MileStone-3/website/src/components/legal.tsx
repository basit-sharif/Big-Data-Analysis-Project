import Link from "next/link";
import type { ReactNode } from "react";

export const LEGAL = {
  updated: "14 November 2026",
  owner: "Abdul Basit (F2024376266)",
  contact: "https://github.com/basit-sharif/Big-Data-Analysis-Project/issues",
};

/** Layout shared by the Terms and Privacy pages: a readable column with a table of contents. */
export function LegalPage({ title, intro, sections }: { title: string; intro: ReactNode; sections: { id: string; title: string; body: ReactNode }[] }) {
  return (
    <article className="mx-auto max-w-3xl">
      <p className="text-sm font-medium text-accent">Sentify · Last updated {LEGAL.updated}</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight text-ink">{title}</h1>
      <div className="mt-4 text-base leading-7 text-ink-2">{intro}</div>

      <nav aria-label="On this page" className="mt-8 rounded-2xl border border-line bg-surface p-5">
        <p className="text-sm font-semibold text-ink">On this page</p>
        <ol className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {sections.map((s, i) => (
            <li key={s.id}><a href={`#${s.id}`} className="text-accent hover:underline">{i + 1}. {s.title}</a></li>
          ))}
        </ol>
      </nav>

      {sections.map((s, i) => (
        <section key={s.id} id={s.id} className="mt-10 scroll-mt-24">
          <h2 className="text-xl font-semibold tracking-tight text-ink">{i + 1}. {s.title}</h2>
          <div className="legal mt-3 space-y-3 text-[15px] leading-7 text-ink-2">{s.body}</div>
        </section>
      ))}

      <p className="mt-12 border-t border-line pt-6 text-sm text-muted">
        See also: <Link href="/terms" className="text-accent hover:underline">Terms &amp; Conditions</Link> ·{" "}
        <Link href="/privacy" className="text-accent hover:underline">Privacy Policy</Link>
      </p>
    </article>
  );
}

export function Ext({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">{children}</a>;
}
