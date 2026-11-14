/** The Sentify mark: a rounded speech bubble (viewer comments) holding three rising bars (insight). */
export function SentifyMark({ size = 28 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 32 32" className="shrink-0">
      <path d="M8 3h16a5 5 0 0 1 5 5v11a5 5 0 0 1-5 5H14l-6.5 5.2a.8.8 0 0 1-1.3-.6V24A5 5 0 0 1 3 19V8a5 5 0 0 1 5-5z" fill="var(--accent)" />
      <rect x="9" y="14.5" width="3.4" height="5" rx="1.2" fill="var(--on-accent)" />
      <rect x="14.3" y="11" width="3.4" height="8.5" rx="1.2" fill="var(--on-accent)" />
      <rect x="19.6" y="7.5" width="3.4" height="12" rx="1.2" fill="var(--on-accent)" />
    </svg>
  );
}
