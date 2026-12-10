"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { REVIEW_LABELS, type MatchRow, type ReviewStatus } from "@/lib/types";
import { daysUntil, fmtDate } from "@/lib/trademark-watch";
import { getCommonWords, saveCommonWord, updateReview } from "./actions";
import { PILL, ReviewControls } from "./review-controls";

type Review = { status: ReviewStatus; notes: string | null };

const REASON: Record<MatchRow["reason"], string> = {
  spelling: "Spelled alike",
  sound: "Sounds alike",
  contained: "Contained in",
};

const RELATION: Record<MatchRow["class_relation"], { label: string; cls: string }> = {
  same: { label: "Same class", cls: "bg-accent-50 text-accent" },
  related: { label: "Related class", cls: "bg-[#fff8e6] text-warning" },
  other: { label: "Other class", cls: "bg-stone text-mute" },
};

function scoreCls(score: number) {
  return score >= 90 ? "bg-accent text-white" : score >= 80 ? "bg-accent-50 text-accent" : "bg-stone text-graphite";
}

export function MatchesTable({ rows }: { rows: MatchRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState<number | null>(null);
  const [reviews, setReviews] = useState<Record<string, Review>>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [saving, startSaving] = useTransition();
  const [dirty, setDirty] = useState(false);
  // Common words recorded per match; loaded when a "Common word" match is opened.
  const [words, setWords] = useState<Record<string, string[]>>({});
  // Message shown in a match's card after saving, e.g. how many other matches were auto-cleared.
  const [notices, setNotices] = useState<Record<string, string | null>>({});

  /** Applies statuses the server changed on other matches (auto-cleared or put back to pending). */
  function applyOthers(ids: string[] | undefined, status: ReviewStatus, note: string | null) {
    if (!ids?.length) return;
    setReviews((r) => {
      const x = { ...r };
      for (const oid of ids) x[oid] = { status, notes: note };
      return x;
    });
    setWords((w) => {
      const x = { ...w };
      for (const oid of ids) delete x[oid]; // reload on open
      return x;
    });
  }

  const openRow = open !== null ? rows[open] : undefined;
  const openStatus = openRow ? (reviews[openRow.id]?.status ?? openRow.review_status) : undefined;
  const openId = openRow?.id;
  const needWords = openStatus === "common_word" && !!openId && !(openId in words);
  useEffect(() => {
    if (!needWords || !openId) return;
    let live = true;
    getCommonWords(openId).then((w) => { if (live) setWords((x) => ({ ...x, [openId]: w })); });
    return () => { live = false; };
  }, [needWords, openId]);

  const reviewOf = (m: MatchRow): Review => reviews[m.id] ?? { status: m.review_status, notes: m.review_notes };

  function save(m: MatchRow, status: ReviewStatus, notes: string | null) {
    const prev = reviewOf(m);
    setReviews((r) => ({ ...r, [m.id]: { status, notes } }));
    setErrors((e) => ({ ...e, [m.id]: null }));
    setDirty(true);
    setWords((w) => ({ ...w, [m.id]: [] })); // any other decision clears recorded words
    setNotices((n) => ({ ...n, [m.id]: null }));
    startSaving(async () => {
      try {
        const { reverted } = await updateReview(m.id, status, notes);
        applyOthers(reverted, "pending", null);
        if (reverted.length)
          setNotices((n) => ({ ...n, [m.id]: `${reverted.length} match${reverted.length === 1 ? "" : "es"} auto-cleared by this one went back to Pending.` }));
      } catch (err) {
        setReviews((r) => ({ ...r, [m.id]: prev }));
        setErrors((e) => ({ ...e, [m.id]: err instanceof Error ? err.message : "Could not save" }));
      }
    });
  }

  function saveCommon(m: MatchRow, list: string[], notes: string | null) {
    const prev = reviewOf(m);
    const prevWords = words[m.id];
    setReviews((r) => ({ ...r, [m.id]: { status: "common_word", notes } }));
    setWords((w) => ({ ...w, [m.id]: list }));
    setErrors((e) => ({ ...e, [m.id]: null }));
    setDirty(true);
    startSaving(async () => {
      const res = await saveCommonWord(m.id, list, notes);
      if (!res.error) {
        applyOthers(res.reverted, "pending", null);
        applyOthers(res.autoCleared, "common_word", `Auto-cleared: shares only "${list.join(", ")}"`);
        const n = res.autoCleared?.length ?? 0;
        setNotices((x) => ({ ...x, [m.id]: n
          ? `Also cleared ${n} other pending match${n === 1 ? "" : "es"} that share only “${list.join(", ")}”. They're under the Common word filter.`
          : "No other pending matches share only these words." }));
      }
      if (res.error) {
        setReviews((r) => ({ ...r, [m.id]: prev }));
        setWords((w) => { const x = { ...w }; if (prevWords) x[m.id] = prevWords; else delete x[m.id]; return x; });
        setErrors((e) => ({ ...e, [m.id]: res.error ?? null }));
      }
    });
  }

  const close = useCallback(() => {
    setOpen(null);
    // Reload the list so reviewed matches drop out of the current filter (e.g. Pending).
    if (dirty) {
      setDirty(false);
      router.refresh();
    }
  }, [dirty, router]);

  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line bg-stone/60 text-[11px] uppercase tracking-[0.12em] text-mute">
            <tr>
              <th className="w-24 px-4 py-2.5 font-medium">Score</th>
              <th className="px-4 py-2.5 font-medium">Client mark</th>
              <th className="px-4 py-2.5 font-medium">Published mark</th>
              <th className="px-4 py-2.5 font-medium">Class</th>
              <th className="w-36 px-4 py-2.5 font-medium">Review</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {rows.map((m, i) => {
              const t = m.trademarks;
              const e = m.journal_entries;
              const r = reviewOf(m);
              return (
                <tr key={m.id} tabIndex={0} onClick={() => setOpen(i)}
                  onKeyDown={(ev) => ev.key === "Enter" && setOpen(i)}
                  className="group cursor-pointer hover:bg-paper focus:bg-paper focus:outline-none">
                  <td className="px-4 py-3">
                    <span className={`inline-block w-12 rounded px-2 py-0.5 text-center font-semibold tabular-nums ${scoreCls(m.score)}`}>
                      {m.score}%
                    </span>
                    <span className="mt-1 block text-[11px] text-mute">{REASON[m.reason]}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block font-semibold text-ink">{t.mark}</span>
                    <span className="block truncate text-xs text-mute">{t.client}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block font-semibold text-ink">{e.mark || <em className="font-normal text-mute">Logo only</em>}</span>
                    <span className="block max-w-xs truncate text-xs text-mute">{e.applicant}</span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="tabular-nums text-graphite">{t.class ?? "—"} vs {e.classes?.join(", ")}</span>
                    <span className={`mt-1 block w-fit rounded px-1.5 py-0.5 text-[11px] font-medium ${RELATION[m.class_relation].cls}`}>
                      {RELATION[m.class_relation].label}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${PILL[r.status]}`}>
                      {REVIEW_LABELS[r.status]}
                    </span>
                    {r.notes && <span className="mt-1 block truncate text-[11px] text-mute" title={r.notes}>“{r.notes}”</span>}
                  </td>
                  <td className="pr-4 text-mute group-hover:text-accent">›</td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-mute">No matches for these filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {open !== null && rows[open] && (
        <MatchDetail
          key={rows[open].id}
          m={rows[open]}
          review={reviewOf(rows[open])}
          words={words[rows[open].id] ?? null}
          notice={notices[rows[open].id] ?? null}
          onSaveCommon={(w, n) => saveCommon(rows[open], w, n)}
          position={`${open + 1} of ${rows.length}`}
          saving={saving}
          error={errors[rows[open].id]}
          onSave={(s, n) => save(rows[open], s, n)}
          onPrev={open > 0 ? () => setOpen(open - 1) : undefined}
          onNext={open < rows.length - 1 ? () => setOpen(open + 1) : undefined}
          onClose={close}
        />
      )}
    </>
  );
}

function MatchDetail({ m, review, words, notice, position, saving, error, onSave, onSaveCommon, onPrev, onNext, onClose }: {
  m: MatchRow;
  review: Review;
  words: string[] | null;
  notice: string | null;
  onSaveCommon: (words: string[], notes: string | null) => void;
  position: string;
  saving: boolean;
  error?: string | null;
  onSave: (status: ReviewStatus, notes: string | null) => void;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
}) {
  const t = m.trademarks;
  const e = m.journal_entries;
  const deviceUrl = useDeviceUrl(t.device);
  const deadline = e.journals.opposition_deadline;
  const days = deadline ? daysUntil(deadline) : null;

  useEffect(() => {
    function onKey(ev: KeyboardEvent) {
      const typing = ev.target instanceof HTMLElement && ["INPUT", "TEXTAREA"].includes(ev.target.tagName);
      if (ev.key === "Escape") onClose();
      else if (!typing && ev.key === "ArrowLeft") onPrev?.();
      else if (!typing && ev.key === "ArrowRight") onNext?.();
    }
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose, onPrev, onNext]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center sm:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Match details" onClick={(ev) => ev.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-xl bg-paper shadow-2xl sm:rounded-xl">

        {/* Header */}
        <div className="flex items-start gap-4 border-b border-line bg-white px-5 py-4">
          <span className={`rounded-md px-3 py-1.5 font-serif text-2xl tabular-nums ${scoreCls(m.score)}`}>{m.score}%</span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[0.12em] text-mute">{REASON[m.reason]} · {RELATION[m.class_relation].label}</p>
            <h2 className="mt-0.5 font-serif text-xl text-ink sm:text-2xl">
              {t.mark} <span className="text-mute">vs</span> {e.mark || "Logo only"}
            </h2>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <span className={`rounded px-2 py-0.5 text-xs font-medium ${PILL[review.status]}`}>{REVIEW_LABELS[review.status]}</span>
              {m.is_own_mark && <span className="rounded bg-success/10 px-2 py-0.5 text-xs font-medium text-success">Own application</span>}
              {m.reviewed_at && review.status !== "pending" && (
                <span className="text-xs text-mute">Reviewed {fmtDate(m.reviewed_at)}</span>
              )}
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1.5 text-mute hover:bg-stone hover:text-ink">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 overflow-y-auto px-5 py-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Panel title="Client mark" mark={t.mark} image={deviceUrl}>
              <Field label="Client">{t.client}</Field>
              <Field label="Class">{t.class ?? "—"}</Field>
              <Field label="Status">{t.status || "—"}</Field>
              <Field label="Application no.">{t.application_no || "—"}</Field>
              <Field label="Filed">{fmtDate(t.filing_date)}</Field>
              <Field label="Registered">{fmtDate(t.registration_date)}</Field>
              {t.renewed_upto && <Field label="Renewed up to">{fmtDate(t.renewed_upto)}</Field>}
              {t.remarks && <Field label="Remarks" wide>{t.remarks}</Field>}
            </Panel>
            <Panel title="Published in journal" mark={e.mark || "Logo only"} accent>
              <Field label="Applicant" wide>{e.applicant || "—"}</Field>
              <Field label="Class">{e.classes?.join(", ") || "—"}</Field>
              <Field label="Application no.">{e.application_no}</Field>
              <Field label="Filed">{fmtDate(e.filing_date)}</Field>
              <Field label="Journal">No. {e.journals.journal_no}, page {e.page_no ?? "—"}</Field>
              {e.agent && <Field label="Agent" wide>{e.agent}</Field>}
              {e.disclaimer && <Field label="Disclaimer" wide>{e.disclaimer}</Field>}
            </Panel>
          </div>

          {e.goods && (
            <section className="rounded-lg border border-line bg-white px-4 py-3">
              <h3 className="text-[11px] font-medium uppercase tracking-[0.12em] text-mute">Goods / services (published mark)</h3>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-graphite">{e.goods}</p>
            </section>
          )}

          <div className="grid gap-4 md:grid-cols-5">
            <section className="rounded-lg border border-line bg-white px-4 py-3 md:col-span-3">
              <h3 className="text-[11px] font-medium uppercase tracking-[0.12em] text-mute">Why it was flagged</h3>
              <div className="mt-3 space-y-3">
                <ScoreBar label="Spelling" hint="Letters compared directly" value={m.spelling_score} top={m.reason === "spelling"} />
                <ScoreBar label="Sound" hint="How the marks are pronounced" value={m.sound_score} top={m.reason === "sound"} />
                <ScoreBar label="Contained" hint="Client mark appears inside the published mark" value={m.contained_score} top={m.reason === "contained"} />
              </div>
              <p className="mt-3 text-xs text-mute">The highest of the three is the match score. Flagged at 75% or more.</p>
            </section>
            <section className={`rounded-lg border px-4 py-3 md:col-span-2 ${
              days !== null && days >= 0 ? "border-accent-300 bg-accent-50" : "border-line bg-white"}`}>
              <h3 className="text-[11px] font-medium uppercase tracking-[0.12em] text-mute">Opposition deadline (TM-5)</h3>
              <p className="mt-1 font-serif text-2xl text-accent">{fmtDate(deadline)}</p>
              <p className="text-xs text-mute">
                {days === null ? "" : days < 0 ? `Passed ${-days} days ago` : days === 0 ? "Due today" : `${days} days left`}
              </p>
              <p className="mt-2 text-xs text-mute">Journal dated {fmtDate(e.journals.journal_date)} + 2 months.</p>
            </section>
          </div>
        </div>

        {/* Footer: decision */}
        <div className="border-t border-line bg-white px-5 py-4">
          <ReviewControls status={review.status} notes={review.notes} words={words}
            clientMark={t.mark} publishedMark={e.mark}
            onSave={onSave} onSaveCommon={onSaveCommon} saving={saving} error={error} />
          {notice && <p className="mt-2 rounded-md bg-graphite/10 px-3 py-2 text-xs text-graphite">{notice}</p>}
          <div className="mt-3 flex items-center justify-between text-xs text-mute">
            <button onClick={onPrev} disabled={!onPrev} className="rounded px-2 py-1 hover:bg-stone disabled:opacity-30">← Previous</button>
            <span className="hidden sm:inline">{position} · use ← → to move, Esc to close</span>
            <span className="sm:hidden">{position}</span>
            <button onClick={onNext} disabled={!onNext} className="rounded px-2 py-1 hover:bg-stone disabled:opacity-30">Next →</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Short-lived link to a client's device image (private bucket). */
function useDeviceUrl(path: string | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return;
    let live = true;
    createClient().storage.from("devices").createSignedUrl(path, 3600)
      .then(({ data }) => { if (live) setUrl(data?.signedUrl ?? null); });
    return () => { live = false; };
  }, [path]);
  return path ? url : null;
}

function Panel({ title, mark, image, accent, children }: {
  title: string;
  mark: string | null;
  image?: string | null;
  accent?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={`rounded-lg border bg-white ${accent ? "border-accent-300" : "border-line"}`}>
      <div className="flex items-start gap-3 border-b border-line/70 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className={`text-[11px] font-medium uppercase tracking-[0.12em] ${accent ? "text-accent" : "text-mute"}`}>{title}</p>
          <p className="mt-0.5 font-serif text-xl text-ink">{mark || "—"}</p>
        </div>
        {image && (
          <a href={image} target="_blank" rel="noreferrer" title="Open device image"
            className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-line bg-white hover:border-accent-300">
            {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage */}
            <img src={image} alt="Device" className="max-h-full max-w-full object-contain" />
          </a>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 px-4 py-3">{children}</dl>
    </section>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <dt className="text-[11px] text-mute">{label}</dt>
      <dd className="text-sm text-ink">{children}</dd>
    </div>
  );
}

function ScoreBar({ label, hint, value, top }: { label: string; hint: string; value: number; top: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className={top ? "font-semibold text-ink" : "text-graphite"}>
          {label} <span className="text-xs font-normal text-mute">· {hint}</span>
        </span>
        <span className={`tabular-nums ${top ? "font-semibold text-accent" : "text-graphite"}`}>{value}%</span>
      </div>
      <div className="relative mt-1 h-1.5 rounded-full bg-stone">
        <div className={`h-full rounded-full ${top ? "bg-accent" : "bg-accent-300"}`} style={{ width: `${value}%` }} />
        <div className="absolute inset-y-[-3px] left-[75%] w-px bg-ink/40" title="75% threshold" />
      </div>
    </div>
  );
}
