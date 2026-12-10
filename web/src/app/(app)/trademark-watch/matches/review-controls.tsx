"use client";

import { useState } from "react";
import { REVIEW_LABELS, type ReviewStatus } from "@/lib/types";
import { wordsOf } from "@/lib/words";

const ACTIVE: Record<ReviewStatus, string> = {
  pending: "border-line text-graphite",
  not_conflict: "border-success bg-success text-white",
  oppose: "border-accent bg-accent text-white",
  common_word: "border-graphite bg-graphite text-white",
};

export const PILL: Record<ReviewStatus, string> = {
  pending: "bg-stone text-graphite",
  not_conflict: "bg-success/10 text-success",
  oppose: "bg-accent text-white",
  common_word: "bg-graphite/10 text-graphite",
};

/** Decision buttons, the "Common word" picker, and notes. The parent owns the saved state. */
export function ReviewControls({ status, notes, words, clientMark, publishedMark, onSave, onSaveCommon, saving, error }: {
  status: ReviewStatus;
  notes: string | null;
  /** Words saved for this match if it's a Common word (null while loading). */
  words: string[] | null;
  clientMark: string | null;
  publishedMark: string | null;
  onSave: (status: ReviewStatus, notes: string | null) => void;
  onSaveCommon: (words: string[], notes: string | null) => void;
  saving?: boolean;
  error?: string | null;
}) {
  const [note, setNote] = useState(notes ?? "");
  const [picking, setPicking] = useState(false);
  const [selected, setSelected] = useState<string[] | null>(null); // null = use saved words
  const [typed, setTyped] = useState("");

  const a = wordsOf(clientMark);
  const b = wordsOf(publishedMark);
  const shared = [...new Set(a.filter((w) => b.includes(w)))];
  const others = [...new Set([...a, ...b])].filter((w) => !shared.includes(w));

  const current = selected ?? words ?? [];
  // First time picking: pre-select the shared words, since they're almost always the reason.
  const chosen = selected ?? (status === "common_word" ? current : shared);
  const showPicker = picking || status === "common_word";
  const extra = chosen.filter((w) => !shared.includes(w) && !others.includes(w));

  function toggle(w: string) {
    setSelected(chosen.includes(w) ? chosen.filter((x) => x !== w) : [...chosen, w]);
  }
  function addTyped() {
    const w = typed.trim().toLowerCase();
    if (w && !chosen.includes(w)) setSelected([...chosen, w]);
    setTyped("");
  }

  function click(s: ReviewStatus) {
    if (s === "common_word") {
      if (status === "common_word") { setPicking(false); setSelected(null); onSave("pending", note); }
      else setPicking((p) => !p);
      return;
    }
    setPicking(false);
    setSelected(null);
    onSave(status === s ? "pending" : s, note);
  }

  const dirty = status !== "common_word" || JSON.stringify([...chosen].sort()) !== JSON.stringify([...(words ?? [])].sort());

  const chip = (w: string, on: boolean, muted = false) => (
    <button key={w} type="button" onClick={() => toggle(w)} disabled={saving}
      className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
        on ? "bg-graphite text-white"
          : muted ? "bg-white text-mute ring-1 ring-line hover:text-graphite" : "bg-white text-graphite ring-1 ring-graphite/40 hover:bg-stone"}`}>
      {on && "✓ "}{w}
    </button>
  );

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-3">
        {(["not_conflict", "oppose", "common_word"] as ReviewStatus[]).map((s) => {
          const on = status === s || (s === "common_word" && picking);
          return (
            <button key={s} type="button" disabled={saving} onClick={() => click(s)}
              className={`rounded-md border px-3 py-2 text-sm font-medium transition disabled:opacity-50 ${
                on ? ACTIVE[s] : "border-line bg-white text-graphite hover:bg-stone"}`}>
              {REVIEW_LABELS[s]}
            </button>
          );
        })}
      </div>

      {showPicker && (
        <div className="space-y-2.5 rounded-md border border-line bg-paper px-3 py-3">
          <p className="text-xs text-graphite">
            Which ordinary word makes these marks look alike? It&apos;s recorded so future journals can skip such matches.
          </p>
          {status === "common_word" && words === null ? (
            <p className="text-xs text-mute">Loading…</p>
          ) : (
            <>
              {shared.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] uppercase tracking-[0.12em] text-mute">In both</span>
                  {shared.map((w) => chip(w, chosen.includes(w)))}
                </div>
              )}
              {others.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] uppercase tracking-[0.12em] text-mute">Other words</span>
                  {others.map((w) => chip(w, chosen.includes(w), true))}
                </div>
              )}
              {extra.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] uppercase tracking-[0.12em] text-mute">Added</span>
                  {extra.map((w) => chip(w, true))}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type another word…"
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTyped(); } }}
                  className="w-48 rounded-md border border-line bg-white px-2.5 py-1.5 text-xs focus:border-accent focus:outline-none" />
                {typed.trim() && (
                  <button type="button" onClick={addTyped} className="text-xs font-medium text-accent hover:underline">Add</button>
                )}
                <button type="button" disabled={saving || chosen.length === 0 || !dirty}
                  onClick={() => { onSaveCommon(chosen, note); setPicking(false); setSelected(null); }}
                  className="ml-auto rounded-md bg-graphite px-3 py-1.5 text-xs font-medium text-white transition hover:bg-ink disabled:opacity-40">
                  {status === "common_word" ? "Update words" : "Save as common word"}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2}
        onBlur={() => {
          if (note === (notes ?? "")) return;
          if (status !== "common_word") onSave(status, note);
          else if (words?.length) onSaveCommon(words, note); // keep the saved words, just update the note
        }}
        placeholder="Notes for the file (saved automatically)…"
        className="w-full resize-y rounded-md border border-line bg-paper px-3 py-2 text-sm focus:border-accent focus:outline-none" />
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
