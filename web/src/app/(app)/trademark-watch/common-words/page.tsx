import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/trademark-watch";
import type { WordStatus } from "./actions";
import { WordActions } from "./word-actions";

export const metadata: Metadata = { title: "Common words · Trademark Watch" };

type WordRow = {
  word: string;
  status: WordStatus;
  times_tagged: number;
  client_classes: number[];
  last_tagged_at: string | null;
  decided_at: string | null;
};

type Tag = {
  word: string;
  client_mark: string | null;
  published_mark: string | null;
  client_class: number | null;
  published_classes: number[] | null;
  journal_no: number | null;
  created_at: string;
};

const FILTERS: { key: string; label: string }[] = [
  { key: "all", label: "All" },
  { key: "collecting", label: "Collecting" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

const STATUS_STYLE: Record<WordStatus, string> = {
  collecting: "bg-stone text-graphite",
  approved: "bg-success/10 text-success",
  rejected: "bg-accent-50 text-mute line-through",
};

const STATUS_LABEL: Record<WordStatus, string> = {
  collecting: "Collecting",
  approved: "Approved",
  rejected: "Rejected",
};

export default async function CommonWordsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = "all" } = await searchParams;
  const supabase = await createClient();

  let wq = supabase.from("common_word_stats").select("*")
    .order("times_tagged", { ascending: false }).order("word");
  if (status !== "all") wq = wq.eq("status", status);
  const [{ data: words, error }, { data: tags }] = await Promise.all([
    wq,
    supabase.from("common_word_tags")
      .select("word, client_mark, published_mark, client_class, published_classes, journal_no, created_at")
      .order("created_at", { ascending: false }).limit(5000),
  ]);

  const rows = (words ?? []) as WordRow[];
  const byWord = new Map<string, Tag[]>();
  for (const t of (tags ?? []) as Tag[]) byWord.set(t.word, [...(byWord.get(t.word) ?? []), t]);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-8">
      <PageHeader eyebrow="Trademark Watch" title="Common words">
        Ordinary words recorded when a match was marked <b>Common word</b>. Approve a word once you&apos;re sure it
        shouldn&apos;t cause matches. Approved words will be used by the matching engine in a later update.
      </PageHeader>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <Link key={f.key} href={f.key === "all" ? "/trademark-watch/common-words" : `/trademark-watch/common-words?status=${f.key}`}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              status === f.key ? "bg-ink text-white" : "bg-white text-graphite ring-1 ring-line hover:bg-stone"}`}>
            {f.label}
          </Link>
        ))}
      </div>

      {error ? (
        <p className="rounded-md bg-accent-50 px-3 py-2 text-sm text-danger">
          Could not load common words: {error.message}. Has <code>supabase/common_words.sql</code> been run?
        </p>
      ) : rows.length === 0 ? (
        <p className="rounded-lg border border-line bg-white px-4 py-10 text-center text-sm text-mute">
          {status === "all"
            ? "No common words yet. In Review matches, open a match and choose “Common word” to record one."
            : "No words with this status."}
        </p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-white">
          <ul className="divide-y divide-line/70">
            {rows.map((w) => {
              const examples = byWord.get(w.word) ?? [];
              return (
                <li key={w.word}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-paper">
                      <span className="w-4 text-mute transition group-open:rotate-90">›</span>
                      <span className="min-w-32 flex-1">
                        <span className="font-serif text-lg text-ink">{w.word}</span>
                        <span className={`ml-2 rounded px-1.5 py-0.5 text-[11px] font-medium ${STATUS_STYLE[w.status]}`}>
                          {STATUS_LABEL[w.status]}
                        </span>
                      </span>
                      <span className="w-24 text-sm tabular-nums text-graphite">
                        <b className="text-ink">{w.times_tagged}</b> time{w.times_tagged === 1 ? "" : "s"}
                      </span>
                      <span className="w-40 text-xs text-mute">
                        {w.client_classes.length ? `Class ${[...w.client_classes].sort((a, b) => a - b).join(", ")}` : "—"}
                      </span>
                      <span className="w-28 text-xs text-mute">{w.last_tagged_at ? `Last ${fmtDate(w.last_tagged_at)}` : ""}</span>
                      <span className="ml-auto"><WordActions word={w.word} status={w.status} /></span>
                    </summary>
                    <div className="border-t border-line/70 bg-paper/60 px-4 py-3 pl-12">
                      {examples.length === 0 ? (
                        <p className="text-xs text-mute">No matches recorded.</p>
                      ) : (
                        <ul className="space-y-1.5 text-sm">
                          {examples.map((t, i) => (
                            <li key={i} className="flex flex-wrap gap-x-2 text-graphite">
                              <span className="font-medium text-ink">{t.client_mark}</span>
                              <span className="text-xs text-mute">class {t.client_class ?? "—"}</span>
                              <span className="text-mute">vs</span>
                              <span className="font-medium text-ink">{t.published_mark}</span>
                              <span className="text-xs text-mute">
                                class {t.published_classes?.join(", ") || "—"} · journal {t.journal_no ?? "—"} · {fmtDate(t.created_at)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </main>
  );
}
