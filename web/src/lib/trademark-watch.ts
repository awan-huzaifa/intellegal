import type { SupabaseClient } from "@supabase/supabase-js";
import { INACTIVE_STATUSES } from "./types";

export const MATCH_SELECT = `id, score, spelling_score, sound_score, contained_score, reason, class_relation, is_own_mark,
  review_status, review_notes, reviewed_at,
  trademarks!inner(client, mark, class, status, application_no, filing_date, registration_date, renewed_upto, remarks, device),
  journal_entries!inner(application_no, mark, classes, applicant, agent, goods, disclaimer, filing_date, page_no,
    journals!inner(journal_no, journal_date, opposition_deadline))`;

/** Minimal select for counts. The joins must be present because matchesQuery filters on
 *  trademarks.* and journal_entries.*. With plain "id", PostgREST rejects the query (PGRST108). */
export const COUNT_SELECT = "id, trademarks!inner(id), journal_entries!inner(id)";

export type MatchFilters = {
  journalId?: string;
  review?: string; // pending | not_conflict | oppose | common_word | cleared (not_conflict + common_word) | all
  classes?: string; // close | same | all
  includeInactive?: boolean;
  includeOwn?: boolean;
  minScore?: number;
  q?: string;
};

/** Matches query with the review-screen filters applied. Defaults = the lawyer's to-do list. */
export function matchesQuery(
  supabase: SupabaseClient,
  f: MatchFilters,
  select = MATCH_SELECT,
  opts: { count?: "exact"; head?: boolean } = {},
) {
  const review = f.review ?? "pending";
  const classes = f.classes ?? "close";

  let query = supabase.from("matches").select(select, opts).gte("score", f.minScore ?? 75);
  if (f.journalId) query = query.eq("journal_entries.journal_id", f.journalId);
  if (review === "cleared") query = query.in("review_status", ["not_conflict", "common_word"]);
  else if (review !== "all") query = query.eq("review_status", review);
  if (classes === "close") query = query.in("class_relation", ["same", "related"]);
  if (classes === "same") query = query.eq("class_relation", "same");
  if (!f.includeOwn) query = query.eq("is_own_mark", false);
  if (!f.includeInactive)
    query = query.or(
      `status.is.null,status.not.in.(${INACTIVE_STATUSES.map((s) => `"${s}"`).join(",")})`,
      { referencedTable: "trademarks" },
    );
  if (f.q) {
    const q = f.q.replace(/[%,()]/g, " ").trim();
    if (q) query = query.or(`client.ilike.%${q}%,mark.ilike.%${q}%`, { referencedTable: "trademarks" });
  }
  return query;
}

export function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  const date = d.length === 10 ? new Date(d + "T00:00:00") : new Date(d);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Whole days from today until `d` (negative = in the past). */
export function daysUntil(d: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(d + "T00:00:00").getTime() - today.getTime()) / 86_400_000);
}
