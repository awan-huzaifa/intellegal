"use client";

import { useState, useTransition } from "react";
import { deleteJournal } from "./actions";

/** Two-step delete: click Delete, then confirm in place (no browser dialog). */
export function DeleteJournal({ id, journalNo, reviewed }: { id: string; journalNo: number; reviewed: number }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!confirming)
    return (
      <button onClick={() => { setConfirming(true); setError(null); }}
        className="rounded px-2 py-1 text-xs font-medium text-mute hover:bg-accent-50 hover:text-danger">
        Delete
      </button>
    );

  return (
    <div className="ml-auto max-w-xs space-y-1.5 rounded-md border border-accent-300 bg-accent-50 p-2.5 text-left text-xs">
      <p className="text-ink">
        Delete journal <b>No. {journalNo}</b>, its entries, matches and PDF?
        {reviewed > 0 && (
          <span className="mt-1 block font-medium text-danger">
            {reviewed} reviewed decision{reviewed === 1 ? "" : "s"} will be lost.
          </span>
        )}
      </p>
      {error && <p className="text-danger">{error}</p>}
      <div className="flex justify-end gap-1.5">
        <button onClick={() => setConfirming(false)} disabled={pending}
          className="rounded px-2 py-1 font-medium text-graphite hover:bg-white">Cancel</button>
        <button disabled={pending}
          onClick={() => start(async () => {
            const res = await deleteJournal(id);
            if (res.error) setError(res.error);
          })}
          className="rounded bg-danger px-2.5 py-1 font-medium text-white hover:opacity-90 disabled:opacity-50">
          {pending ? "Deleting…" : "Delete journal"}
        </button>
      </div>
    </div>
  );
}
