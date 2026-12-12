import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Clients" };

const PAGE_SIZE = 50;
const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));

type Row = { id: string; code: string; name: string; nationality: string | null; address: string | null };
type Search = { q?: string; letter?: string; page?: string; saved?: string };

function href(sp: { q?: string; letter?: string }, page = 1) {
  const p = new URLSearchParams();
  if (sp.q) p.set("q", sp.q);
  if (sp.letter) p.set("letter", sp.letter);
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return `/clients${s ? `?${s}` : ""}`;
}

export default async function ClientsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = sp.q?.replace(/[%,()]/g, " ").trim();
  const letter = sp.letter && /^[A-Z]$/.test(sp.letter) ? sp.letter : undefined;

  const supabase = await createClient();
  let query = supabase.from("clients").select("id, code, name, nationality, address", { count: "exact" });
  if (q) query = query.or(`code.ilike.%${q}%,name.ilike.%${q}%,nationality.ilike.%${q}%`);
  if (letter) query = query.ilike("code", `${letter}%`);
  const { data, count, error } = await query.order("code").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const rows = (data ?? []) as Row[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const chip = "rounded px-2 py-1 text-xs font-medium transition";

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader eyebrow="Records" title="Clients">
          The firm&apos;s client directory.
        </PageHeader>
        <Link href="/clients/new"
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-700">
          + Add client
        </Link>
      </div>

      {sp.saved && <p className="rounded-md bg-success/10 px-3 py-2 text-sm text-success">Saved “{sp.saved}”.</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form action="/clients">
          {letter && <input type="hidden" name="letter" value={letter} />}
          <input name="q" defaultValue={sp.q} placeholder="Search code, name or nationality…"
            className="w-80 max-w-full rounded-full border border-line bg-white px-4 py-2 text-sm focus:border-accent focus:outline-none" />
        </form>
        <p className="text-sm text-mute">
          <span className="font-semibold text-ink">{total.toLocaleString()}</span> client{total === 1 ? "" : "s"}
          {pages > 1 && <> · page {page} of {pages}</>}
        </p>
      </div>

      <nav className="flex flex-wrap gap-1" aria-label="Filter by letter">
        <Link href={href({ q: sp.q })}
          className={`${chip} ${!letter ? "bg-accent text-white" : "bg-white text-graphite ring-1 ring-line hover:bg-stone"}`}>All</Link>
        {LETTERS.map((L) => (
          <Link key={L} href={href({ q: sp.q, letter: L })}
            className={`${chip} w-7 text-center ${letter === L ? "bg-accent text-white" : "bg-white text-graphite ring-1 ring-line hover:bg-stone"}`}>
            {L}
          </Link>
        ))}
      </nav>

      {error && <p className="rounded-md bg-accent-50 px-3 py-2 text-sm text-danger">Error: {error.message}</p>}

      <div className="overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line bg-stone/60 text-[11px] uppercase tracking-[0.12em] text-mute">
            <tr>
              <th className="w-24 px-4 py-2.5 font-medium">Code</th>
              <th className="px-4 py-2.5 font-medium">Name</th>
              <th className="px-4 py-2.5 font-medium">Nationality</th>
              <th className="px-4 py-2.5 font-medium">Address</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {rows.map((c) => {
              const open = `/clients/${c.id}`;
              return (
                <tr key={c.id} className="group hover:bg-paper">
                  <td className="px-4 py-2.5 tabular-nums text-mute"><Link href={open} className="block">{c.code}</Link></td>
                  <td className="px-4 py-2.5">
                    <Link href={open} className="block font-semibold text-ink group-hover:text-accent">{c.name}</Link>
                  </td>
                  <td className="px-4 py-2.5 text-graphite"><Link href={open} className="block">{c.nationality || "—"}</Link></td>
                  <td className="max-w-md truncate px-4 py-2.5 text-graphite">
                    <Link href={open} className="block truncate">{c.address || "—"}</Link>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && !error && (
              <tr><td colSpan={4} className="px-4 py-12 text-center text-mute">No clients found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <nav className="flex justify-center gap-2 text-sm">
          {page > 1 && <Link href={href(sp, page - 1)} className="rounded-full bg-white px-3 py-1 ring-1 ring-line hover:bg-stone">← Previous</Link>}
          {page < pages && <Link href={href(sp, page + 1)} className="rounded-full bg-white px-3 py-1 ring-1 ring-line hover:bg-stone">Next →</Link>}
        </nav>
      )}
    </main>
  );
}
