import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader, Stat, linkCls } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { INACTIVE_STATUSES, type Journal, type MatchRow } from "@/lib/types";
import { COUNT_SELECT, MATCH_SELECT, daysUntil, fmtDate, matchesQuery } from "@/lib/trademark-watch";

export const metadata: Metadata = { title: "Trademark Watch" };

export default async function TrademarkWatchOverview() {
  const supabase = await createClient();

  const { data: journals } = await supabase
    .from("journals")
    .select("id, journal_no, journal_date, opposition_deadline, entry_count")
    .order("journal_no", { ascending: false })
    .limit(1);
  const journal = (journals?.[0] ?? null) as Journal | null;
  const scope = { journalId: journal?.id };
  const all = { ...scope, classes: "all", includeInactive: true };
  const head = { count: "exact" as const, head: true };

  const [marks, activeMarks, pending, oppose, cleared, top] = await Promise.all([
    supabase.from("trademarks").select("id", head),
    supabase.from("trademarks").select("id", head)
      .or(`status.is.null,status.not.in.(${INACTIVE_STATUSES.map((s) => `"${s}"`).join(",")})`),
    matchesQuery(supabase, scope, COUNT_SELECT, head),
    matchesQuery(supabase, { ...all, review: "oppose" }, COUNT_SELECT, head),
    matchesQuery(supabase, { ...all, review: "not_conflict" }, COUNT_SELECT, head),
    matchesQuery(supabase, scope, MATCH_SELECT).order("score", { ascending: false }).order("id").limit(8),
  ]);
  const topRows = (top.data ?? []) as unknown as MatchRow[];
  const days = journal?.opposition_deadline ? daysUntil(journal.opposition_deadline) : null;
  const q = journal ? `journal=${journal.journal_no}&` : "";

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-8">
      <PageHeader eyebrow="Trademark Watch" title="Overview">
        Each new Trade Marks Journal is compared against the firm&apos;s client marks. Published marks that look or
        sound 75% or more alike are flagged for review before the opposition deadline.
      </PageHeader>

      {!journal ? (
        <Card title="No journal yet">
          <p className="px-4 py-6 text-sm text-mute">
            Upload the latest Trade Marks Journal PDF to start. <Link href="/trademark-watch/journals" className={linkCls}>Upload a journal</Link>
          </p>
        </Card>
      ) : (
        <>
          <section className={`flex flex-wrap items-center justify-between gap-4 rounded-lg border px-5 py-4 ${
            days !== null && days < 0 ? "border-line bg-white" : "border-accent-300 bg-accent-50"}`}>
            <div>
              <p className="text-[11px] uppercase tracking-[0.12em] text-mute">Latest journal</p>
              <p className="mt-0.5 font-serif text-2xl text-ink">
                No. {journal.journal_no} <span className="text-base text-mute">· {fmtDate(journal.journal_date)} · {journal.entry_count?.toLocaleString()} entries</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-[0.12em] text-mute">Opposition deadline (TM-5)</p>
              <p className="mt-0.5 font-serif text-2xl text-accent">{fmtDate(journal.opposition_deadline)}</p>
              <p className="text-xs text-mute">
                {days === null ? "" : days < 0 ? `Passed ${-days} days ago` : days === 0 ? "Today" : `${days} days left`}
              </p>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-3">
            <Stat label="To review" value={(pending.count ?? 0).toLocaleString()} tone="accent"
              hint="Active marks · same or related class" href={`/trademark-watch/matches?${q}`} />
            <Stat label="To oppose" value={(oppose.count ?? 0).toLocaleString()}
              hint="Marked Oppose" href={`/trademark-watch/matches?${q}review=oppose&classes=all&inactive=1`} />
            <Stat label="Cleared" value={(cleared.count ?? 0).toLocaleString()} tone="success"
              hint="Marked Not a conflict" href={`/trademark-watch/matches?${q}review=not_conflict&classes=all&inactive=1`} />
          </section>

          <Card title="Strongest matches awaiting review"
            action={<Link href={`/trademark-watch/matches?${q}`} className={linkCls}>Review all →</Link>}>
            {topRows.length === 0 ? (
              <p className="px-4 py-6 text-sm text-mute">Nothing pending. All matches for this journal are reviewed.</p>
            ) : (
              <ul className="divide-y divide-line/70">
                {topRows.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
                    <span className={`w-12 rounded px-2 py-0.5 text-center font-semibold tabular-nums ${
                      m.score >= 90 ? "bg-accent text-white" : m.score >= 80 ? "bg-accent-50 text-accent" : "bg-stone text-graphite"}`}>
                      {m.score}%
                    </span>
                    <span className="min-w-40 flex-1">
                      <span className="font-semibold text-ink">{m.trademarks.mark}</span>
                      <span className="text-xs text-mute"> · {m.trademarks.client} · class {m.trademarks.class}</span>
                    </span>
                    <span className="text-mute">vs</span>
                    <span className="min-w-40 flex-1">
                      <span className="font-semibold text-ink">{m.journal_entries.mark}</span>
                      <span className="text-xs text-mute"> · class {m.journal_entries.classes?.join(", ")} · page {m.journal_entries.page_no}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      <p className="text-xs text-mute">
        Watching {(activeMarks.count ?? 0).toLocaleString()} active client marks
        ({(marks.count ?? 0).toLocaleString()} in total, including abandoned and lapsed).
      </p>
    </main>
  );
}
