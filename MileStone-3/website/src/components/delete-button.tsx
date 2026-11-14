"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Deletes one analysis (id) or all of the user's data (no id), after asking first. */
export function DeleteButton({ id, label, confirmText, redirectTo }: { id?: string; label: string; confirmText: string; redirectTo: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function remove() {
    if (!window.confirm(confirmText)) return;
    setBusy(true);
    setError(null);
    const res = await fetch(id ? `/api/analyses/${id}` : "/api/analyses", { method: "DELETE" });
    if (!res.ok) {
      setBusy(false);
      setError("Couldn't delete. Please try again.");
      return;
    }
    router.push(redirectTo);
    router.refresh();
  }
  return (
    <span className="inline-flex items-center gap-3">
      <button onClick={remove} disabled={busy}
        className="rounded-full border border-line px-4 py-2 text-sm text-bad hover:bg-surface-2 disabled:opacity-50">
        {busy ? "Deleting…" : label}
      </button>
      {error && <span role="alert" className="text-sm text-bad">{error}</span>}
    </span>
  );
}
