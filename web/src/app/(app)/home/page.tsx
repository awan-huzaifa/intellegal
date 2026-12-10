import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/sidebar";
import { PageHeader, Stat } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { COUNT_SELECT, daysUntil, fmtDate, matchesQuery } from "@/lib/trademark-watch";
import { TOOLS } from "@/lib/tools";

export const metadata: Metadata = { title: "Home" };

function greeting() {
  const h = Number(new Date().toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Karachi" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function HomePage() {
  const supabase = await createClient();

  const [{ data: latest }, pending, oppose] = await Promise.all([
    supabase.from("journals").select("journal_no, opposition_deadline").order("journal_no", { ascending: false }).limit(1),
    matchesQuery(supabase, {}, COUNT_SELECT, { count: "exact", head: true }),
    matchesQuery(supabase, { review: "oppose", classes: "all", includeInactive: true }, COUNT_SELECT, { count: "exact", head: true }),
  ]);
  const journal = latest?.[0];
  const days = journal?.opposition_deadline ? daysUntil(journal.opposition_deadline) : null;

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-8">
      <PageHeader eyebrow="Intellegal Platform" title={greeting()}>
        Everything that needs your attention across the firm&apos;s tools.
      </PageHeader>

      <section className="grid gap-4 sm:grid-cols-3">
        <Stat label="Matches to review" value={(pending.count ?? 0).toLocaleString()} tone="accent"
          hint="Trademark Watch · active marks, same or related class" href="/trademark-watch/matches" />
        <Stat label="Marked to oppose" value={(oppose.count ?? 0).toLocaleString()}
          hint="Oppositions to file" href="/trademark-watch/matches?review=oppose&classes=all&inactive=1" />
        <Stat label="Latest journal" value={journal ? `No. ${journal.journal_no}` : "—"}
          tone={days !== null && days < 0 ? "default" : "warning"}
          hint={journal?.opposition_deadline
            ? `Opposition deadline ${fmtDate(journal.opposition_deadline)}${days !== null && days < 0 ? " (passed)" : ` · ${days} days left`}`
            : "No journal uploaded yet"}
          href="/trademark-watch/journals" />
      </section>

      <section>
        <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em] text-mute">Tools</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((tool) => (
            <Link key={tool.href} href={tool.href}
              className="group rounded-lg border border-line bg-white p-5 transition hover:border-accent-300 hover:shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-accent-50 text-accent">
                <Icon name={tool.icon} />
              </div>
              <h3 className="mt-4 font-serif text-xl text-ink group-hover:text-accent">{tool.name}</h3>
              <p className="mt-1 text-sm text-mute">{tool.description}</p>
            </Link>
          ))}
          <div className="flex flex-col justify-center rounded-lg border border-dashed border-line p-5 text-sm text-mute">
            More tools coming soon.
          </div>
        </div>
      </section>
    </main>
  );
}
