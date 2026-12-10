"use client";

import { useState } from "react";
import { REVIEW_LABELS, type ReviewStatus } from "@/lib/types";

const ACTIVE: Record<ReviewStatus, string> = {
  pending: "border-line text-graphite",
  not_conflict: "border-success bg-success text-white",
  oppose: "border-accent bg-accent text-white",
};

export const PILL: Record<ReviewStatus, string> = {
  pending: "bg-stone text-graphite",
  not_conflict: "bg-success/10 text-success",
  oppose: "bg-accent text-white",
};

/** Decision buttons + notes. Controlled: the parent owns the saved state. */
export function ReviewControls({ status, notes, onSave, saving, error }: {
  status: ReviewStatus;
  notes: string | null;
  onSave: (status: ReviewStatus, notes: string | null) => void;
  saving?: boolean;
  error?: string | null;
}) {
  const [note, setNote] = useState(notes ?? "");

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        {(["not_conflict", "oppose"] as ReviewStatus[]).map((s) => (
          <button key={s} type="button" disabled={saving}
            onClick={() => onSave(status === s ? "pending" : s, note)}
            className={`rounded-md border px-3 py-2 text-sm font-medium transition disabled:opacity-50 ${
              status === s ? ACTIVE[s] : "border-line bg-white text-graphite hover:bg-stone"}`}>
            {REVIEW_LABELS[s]}
          </button>
        ))}
      </div>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2}
        onBlur={() => note !== (notes ?? "") && onSave(status, note)}
        placeholder="Notes for the file (saved automatically)…"
        className="w-full resize-y rounded-md border border-line bg-paper px-3 py-2 text-sm focus:border-accent focus:outline-none" />
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
