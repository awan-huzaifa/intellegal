"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { ReviewStatus } from "@/lib/types";
import { sharedWords, wordsOf } from "@/lib/words";

// "common_word" is saved through saveCommonWord, which also records the words.
const STATUSES: ReviewStatus[] = ["pending", "not_conflict", "oppose"];

type MatchInfo = {
  id: string;
  trademarks: { mark: string | null; class: number | null };
  journal_entries: { mark: string | null; classes: number[] | null; journals: { journal_no: number } };
};
const INFO_SELECT = "id, trademarks!inner(mark, class), journal_entries!inner(mark, classes, journals!inner(journal_no))";

/**
 * Puts back to Pending the matches that were auto-cleared because of `sourceId`'s common words
 * (only those still marked Common word). Returns their ids. Errors are ignored, e.g. before
 * supabase/common_words.sql has been run.
 */
async function revertAutoCleared(supabase: SupabaseClient, sourceId: string): Promise<string[]> {
  const { data: tags } = await supabase.from("common_word_tags").select("match_id").eq("auto_from", sourceId);
  const ids = [...new Set((tags ?? []).map((t) => t.match_id as string).filter(Boolean))];
  if (!ids.length) return [];
  const { data: reverted } = await supabase.from("matches")
    .update({ review_status: "pending", review_notes: null, reviewed_at: null })
    .in("id", ids).eq("review_status", "common_word").select("id");
  await supabase.from("common_word_tags").delete().in("match_id", ids).eq("auto", true);
  return (reverted ?? []).map((r) => r.id as string);
}

export async function updateReview(id: string, status: ReviewStatus, notes: string | null): Promise<{ reverted: string[] }> {
  if (!STATUSES.includes(status)) throw new Error("Invalid status");
  const supabase = await createClient();
  const { error } = await supabase
    .from("matches")
    .update({
      review_status: status,
      review_notes: notes?.trim() || null,
      reviewed_at: status === "pending" ? null : new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  // If this match was a "Common word", its words no longer apply, and neither do the
  // matches it auto-cleared.
  const reverted = await revertAutoCleared(supabase, id);
  await supabase.from("common_word_tags").delete().eq("match_id", id);
  // No revalidatePath: the table keeps reviewed rows visible until the detail card is closed,
  // then refreshes itself. Other pages are dynamic and read fresh data on navigation.
  return { reverted };
}

/** Normalises user-entered words: lowercase, trimmed, letters/digits/&/' only, de-duplicated. */
function cleanWords(words: string[]) {
  const out = new Set<string>();
  for (const w of words) {
    const c = w.toLowerCase().replace(/[^\p{L}\p{N}&']+/gu, " ").trim().replace(/\s+/g, " ");
    if (c && c.length <= 40) out.add(c);
  }
  return [...out].slice(0, 10);
}

function tagRow(m: MatchInfo, word: string, auto?: { from: string }) {
  return {
    word,
    match_id: m.id,
    client_mark: m.trademarks.mark,
    published_mark: m.journal_entries.mark,
    client_class: m.trademarks.class,
    published_classes: m.journal_entries.classes,
    journal_no: m.journal_entries.journals.journal_no,
    auto: !!auto,
    auto_from: auto?.from ?? null,
  };
}

export type CommonWordResult = {
  error?: string;
  /** Other pending matches cleared because their marks share only these words. */
  autoCleared?: string[];
  /** Matches auto-cleared by an earlier save of this match, put back to Pending. */
  reverted?: string[];
};

/**
 * Marks a match "Common word" and records which word(s) caused it. Then clears, on the spot,
 * every other pending match whose two marks share only these words (and at least one of them).
 * Marks that share anything else are left for review, since that could be a real conflict.
 */
export async function saveCommonWord(id: string, words: string[], notes: string | null): Promise<CommonWordResult> {
  const list = cleanWords(words);
  if (!list.length) return { error: "Pick or type at least one word." };
  const supabase = await createClient();

  const { data: src, error: mErr } = await supabase.from("matches").select(INFO_SELECT).eq("id", id).single();
  if (mErr || !src) return { error: mErr?.message ?? "Match not found" };
  const m = src as unknown as MatchInfo;

  // Words list first: if supabase/common_words.sql hasn't been run, fail before changing anything.
  const { error: wErr } = await supabase
    .from("common_words").upsert(list.map((word) => ({ word })), { onConflict: "word", ignoreDuplicates: true });
  if (wErr) return { error: /common_words|schema cache/.test(wErr.message) ? "Run supabase/common_words.sql first." : wErr.message };

  // Re-saving with different words: undo what the previous save auto-cleared, then redo below.
  const reverted = await revertAutoCleared(supabase, id);

  const { error: delErr } = await supabase.from("common_word_tags").delete().eq("match_id", id);
  if (delErr) return { error: delErr.message };
  const { error: tagErr } = await supabase.from("common_word_tags").insert(list.map((w) => tagRow(m, w)));
  if (tagErr) return { error: /auto/.test(tagErr.message) ? "Run supabase/common_words.sql again (it was updated)." : tagErr.message };

  const { error: upErr } = await supabase.from("matches").update({
    review_status: "common_word",
    review_notes: notes?.trim() || null,
    reviewed_at: new Date().toISOString(),
  }).eq("id", id);
  if (upErr) return { error: /check constraint/.test(upErr.message) ? "Run supabase/common_words.sql first." : upErr.message };

  // --- Clear other pending matches that share only these words ---
  const allowed = new Set(list.flatMap((w) => wordsOf(w)));
  const candidates = new Map<string, MatchInfo>();
  for (const w of allowed) {
    const { data } = await supabase.from("matches").select(INFO_SELECT)
      .eq("review_status", "pending").neq("id", id)
      .ilike("trademarks.mark", `%${w}%`).ilike("journal_entries.mark", `%${w}%`)
      .limit(2000);
    for (const c of (data ?? []) as unknown as MatchInfo[]) candidates.set(c.id, c);
  }
  const toClear: { m: MatchInfo; shared: string[] }[] = [];
  for (const c of candidates.values()) {
    const shared = sharedWords(c.trademarks.mark, c.journal_entries.mark);
    // Entries (single words or phrases) that both marks fully contain…
    const hits = list.filter((entry) => { const ws = wordsOf(entry); return ws.length > 0 && ws.every((w) => shared.includes(w)); });
    const covered = new Set(hits.flatMap((entry) => wordsOf(entry)));
    // …and nothing else in common.
    if (hits.length && shared.every((w) => covered.has(w))) toClear.push({ m: c, shared: hits });
  }

  let autoCleared: string[] = [];
  if (toClear.length) {
    const ids = toClear.map((x) => x.m.id);
    const label = `Auto-cleared: shares only "${[...allowed].join(", ")}" (from ${m.trademarks.mark} vs ${m.journal_entries.mark})`;
    const { data: done } = await supabase.from("matches")
      .update({ review_status: "common_word", review_notes: label.slice(0, 500), reviewed_at: new Date().toISOString() })
      .in("id", ids).eq("review_status", "pending").select("id");
    autoCleared = (done ?? []).map((r) => r.id as string);
    const cleared = new Set(autoCleared);
    const rows = toClear.filter((x) => cleared.has(x.m.id)).flatMap((x) => x.shared.map((w) => tagRow(x.m, w, { from: id })));
    if (rows.length) await supabase.from("common_word_tags").insert(rows);
  }

  return { autoCleared, reverted };
}

/** Words previously recorded for a match (to show them when the card is reopened). */
export async function getCommonWords(id: string): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("common_word_tags").select("word").eq("match_id", id).order("word");
  return (data ?? []).map((r) => r.word as string);
}
