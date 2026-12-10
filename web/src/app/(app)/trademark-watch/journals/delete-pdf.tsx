"use client";

import { useState, useTransition } from "react";
import { deleteJournalPdf } from "./actions";

/** Two-step "Delete PDF": click, then confirm in place (no browser dialog). */
export function DeletePdf({ journalId, journalNo, sizeMb }: { journalId: string; journalNo: number; sizeMb: number }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!confirming)
    return (
      <button onClick={() => { setConfirming(true); setError(null); }}
        className="rounded px-2 py-1 text-xs font-medium text-mute hover:bg-accent-50 hover:text-danger">
        Delete PDF
      </button>
    );

  return (
    <div className="ml-auto max-w-xs space-y-1.5 rounded-md border border-accent-300 bg-accent-50 p-2.5 text-left text-xs">
      <p className="text-ink">
        Delete the PDF of journal <b>No. {journalNo}</b>{sizeMb > 0 && <> ({sizeMb.toFixed(1)} MB)</>}?
        <span className="mt-1 block text-graphite">
          Its entries, matches and review decisions are kept. To process it again you&apos;d need to upload it again.
        </span>
      </p>
      {error && <p className="text-danger">{error}</p>}
      <div className="flex justify-end gap-1.5">
        <button onClick={() => setConfirming(false)} disabled={pending}
          className="rounded px-2 py-1 font-medium text-graphite hover:bg-white">Cancel</button>
        <button disabled={pending}
          onClick={() => start(async () => {
            const res = await deleteJournalPdf(journalId);
            if (res.error) setError(res.error);
            else setConfirming(false);
          })}
          className="rounded bg-danger px-2.5 py-1 font-medium text-white hover:opacity-90 disabled:opacity-50">
          {pending ? "Deleting…" : "Delete PDF"}
        </button>
      </div>
    </div>
  );
}
