"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { triggerProcessing } from "./trigger";

/** Re-runs processing for a failed or stuck upload. */
export function RetryButton({ uploadId }: { uploadId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function retry() {
    setBusy(true);
    setNote(null);
    // Refresh shortly after starting, so the row switches to "Processing" while the request runs.
    const t = setTimeout(() => router.refresh(), 1500);
    const res = await triggerProcessing(uploadId);
    clearTimeout(t);
    if (!res.ok)
      setNote("noFunction" in res ? "Processing runs on the live site. Locally, start api/worker.py." : res.error);
    setBusy(false);
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <button onClick={retry} disabled={busy}
        className="rounded border border-line px-2 py-0.5 text-xs font-medium text-graphite transition hover:border-accent-300 hover:text-accent disabled:opacity-50">
        {busy ? "Processing…" : "Retry"}
      </button>
      {note && <span className="max-w-48 text-right text-[11px] text-danger">{note}</span>}
    </span>
  );
}
