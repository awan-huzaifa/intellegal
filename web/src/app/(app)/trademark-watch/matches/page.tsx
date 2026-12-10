import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { REVIEW_LABELS, type Journal, type MatchRow, type ReviewStatus } from "@/lib/types";
import { MATCH_SELECT, fmtDate, matchesQuery } from "@/lib/trademark-watch";
import { MatchesTable } from "./matches-table";

export const metadata: Metadata = { title: "Review matches · Trademark Watch" };

const BASE = "/trademark-watch/matches";
const PAGE_SIZE = 100;

type Search = {
  journal?: string;
  review?: string; // pending | not_conflict | oppose | common_word | cleared | all
  classes?: string; // close (same + related) | same | all
  inactive?: string; // "1" to include abandoned/lapsed client marks
  own?: string; // "1" to include the client's own applications
  min?: string; // minimum score
  q?: string; // search client / mark
  page?: string;
};

function href(base: Search, patch: Partial<Search>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...base, page: undefined, ...patch })) if (v) p.set(k, String(v));
  return `${BASE}?${p.toString()}`;
}

const chip = (active: boolean) =>
  `rounded-full px-3 py-1 text-xs font-medium transition ${
    active ? "bg-ink text-white" : "bg-white text-graphite ring-1 ring-line hover:bg-stone"}`;

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[11px] font-medium uppercase tracking-[0.12em] text-mute">{label}</span>
      {children}
    </div>
  );
}

export default async function ReviewMatchesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const supabase = await createClient();

  const { data: journals } = await supabase
    .from("journals")
    .select("id, journal_no, journal_date, opposition_deadline, entry_count")
    .order("journal_no", { ascending: false });
  const journalList = (journals ?? []) as Journal[];
  const journal = journalList.find((j) => String(j.journal_no) === sp.journal) ?? journalList[0];

  const review = sp.review ?? "pending";
  const classes = sp.classes ?? "close";
  const minScore = Math.max(0, Math.min(100, Number(sp.min) || 75));
  const page = Math.max(1, Number(sp.page) || 1);

  const query = matchesQuery(
    supabase,
    {
      journalId: journal?.id,
      review,
      classes,
      includeInactive: sp.inactive === "1",
      includeOwn: sp.own === "1",
      minScore,
      q: sp.q,
    },
    MATCH_SELECT,
    { count: "exact" },
  );

  const { data, count, error } = await query
    .order("score", { ascending: false })
    .order("id")
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const rows = (data ?? []) as unknown as MatchRow[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const deadlinePassed = !!journal?.opposition_deadline && new Date(journal.opposition_deadline) < new Date();

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-8">
      <header>
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent">Trademark Watch</p>
        <h1 className="mt-1 font-serif text-3xl text-ink sm:text-4xl">Review matches</h1>
        <p className="mt-2 max-w-2xl text-sm text-mute">
          Published marks scoring 75% or more against a client mark on spelling, sound or containment.
          Mark each one as not a conflict, to oppose, or as a common word (shares only an ordinary word).
        </p>
      </header>

      {journal ? (
        <section className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">
          <div className="bg-white px-4 py-3">
            <p className="text-[11px] uppercase tracking-[0.12em] text-mute">Journal</p>
            {journalList.length > 1 ? (
              <div className="mt-1 flex flex-wrap gap-1">
                {journalList.map((j) => (
                  <Link key={j.id} href={href(sp, { journal: String(j.journal_no) })} className={chip(j.id === journal.id)}>
                    No. {j.journal_no}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="mt-0.5 font-serif text-xl">No. {journal.journal_no}</p>
            )}
          </div>
          <div className="bg-white px-4 py-3">
            <p className="text-[11px] uppercase tracking-[0.12em] text-mute">Dated</p>
            <p className="mt-0.5 font-serif text-xl">{fmtDate(journal.journal_date)}</p>
          </div>
          <div className="bg-white px-4 py-3">
            <p className="text-[11px] uppercase tracking-[0.12em] text-mute">Entries</p>
            <p className="mt-0.5 font-serif text-xl">{journal.entry_count?.toLocaleString() ?? "—"}</p>
          </div>
          <div className={deadlinePassed ? "bg-accent-50 px-4 py-3" : "bg-white px-4 py-3"}>
            <p className="text-[11px] uppercase tracking-[0.12em] text-mute">Opposition deadline</p>
            <p className={`mt-0.5 font-serif text-xl ${deadlinePassed ? "text-accent" : ""}`}>
              {fmtDate(journal.opposition_deadline)}
              {deadlinePassed && <span className="ml-2 align-middle font-sans text-xs font-medium">Passed</span>}
            </p>
          </div>
        </section>
      ) : (
        <p className="rounded-lg border border-line bg-white p-4 text-sm">No journals loaded yet.</p>
      )}

      <section className="space-y-3 rounded-lg border border-line bg-white px-4 py-4">
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <FilterGroup label="Review">
            {(["pending", "oppose", "not_conflict", "common_word", "all"] as const).map((r) => (
              <Link key={r} href={href(sp, { review: r })} className={chip(review === r)}>
                {r === "all" ? "All" : REVIEW_LABELS[r as ReviewStatus]}
              </Link>
            ))}
          </FilterGroup>
          <FilterGroup label="Class">
            <Link href={href(sp, { classes: "same" })} className={chip(classes === "same")}>Same</Link>
            <Link href={href(sp, { classes: "close" })} className={chip(classes === "close")}>Same + related</Link>
            <Link href={href(sp, { classes: "all" })} className={chip(classes === "all")}>All</Link>
          </FilterGroup>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <FilterGroup label="Min score">
            {[75, 80, 90, 100].map((m) => (
              <Link key={m} href={href(sp, { min: String(m) })} className={chip(minScore === m)}>{m}%</Link>
            ))}
          </FilterGroup>
          <FilterGroup label="Show">
            <Link href={href(sp, { inactive: sp.inactive === "1" ? undefined : "1" })} className={chip(sp.inactive === "1")}>
              Abandoned / lapsed marks
            </Link>
            <Link href={href(sp, { own: sp.own === "1" ? undefined : "1" })} className={chip(sp.own === "1")}>
              Own applications
            </Link>
          </FilterGroup>
          <form action={BASE} className="ml-auto">
            {Object.entries(sp).filter(([k, v]) => v && k !== "q" && k !== "page").map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            <input name="q" defaultValue={sp.q} placeholder="Search client or mark…"
              className="w-56 rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs focus:border-accent focus:outline-none" />
          </form>
        </div>
      </section>

      {error && <p className="rounded-md bg-accent-50 px-3 py-2 text-sm text-danger">Error loading matches: {error.message}</p>}

      <p className="text-sm text-mute">
        <span className="font-semibold text-ink">{total.toLocaleString()}</span> match{total === 1 ? "" : "es"}
        {pages > 1 && <> · page {page} of {pages}</>}
      </p>

      {!error && <MatchesTable rows={rows} />}

      {pages > 1 && (
        <nav className="flex justify-center gap-2">
          {page > 1 && <Link href={href(sp, { page: String(page - 1) })} className={chip(false)}>← Previous</Link>}
          {page < pages && <Link href={href(sp, { page: String(page + 1) })} className={chip(false)}>Next →</Link>}
        </nav>
      )}
    </main>
  );
}
