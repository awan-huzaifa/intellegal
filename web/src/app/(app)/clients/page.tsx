import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { LiveSearch } from "@/components/live-search";
import { createClient } from "@/lib/supabase/server";
import { searchClients } from "./search-actions";

export const metadata: Metadata = { title: "Clients" };

const PAGE_SIZE = 50;
const searchProps = {
  search: searchClients,
  resultsPath: "/clients",
  placeholder: "Search by client name, code or nationality",
  noun: "clients",
};

type Row = { id: string; code: string; name: string; nationality: string | null; address: string | null };
type Search = { q?: string; page?: string; saved?: string };

function href(sp: { q?: string }, page = 1) {
  const p = new URLSearchParams();
  if (sp.q) p.set("q", sp.q);
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return `/clients${s ? `?${s}` : ""}`;
}

export default async function ClientsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = sp.q?.replace(/[%,()]/g, " ").trim();

  const addButton = (
    <Link href="/clients/new"
      className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-700">
      + Add client
    </Link>
  );
  const savedNote = sp.saved && (
    <p className="rounded-md bg-success/10 px-3 py-2 text-sm text-success">Saved “{sp.saved}”.</p>
  );

  // No search yet: just the search box. Clients are only listed after a search.
  if (!q) {
    return (
      <main className="mx-auto flex min-h-[80vh] max-w-7xl flex-col px-4 py-8 sm:px-8">
        <div className="flex justify-end">{addButton}</div>
        <div className="flex flex-1 flex-col items-center justify-center gap-8 pb-24">
          <div className="text-center">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent">Records</p>
            <h1 className="mt-1 font-serif text-4xl text-ink sm:text-5xl">Clients</h1>
            <p className="mt-2 text-sm text-mute">Find a client by name, code or nationality.</p>
          </div>
          <div className="w-full max-w-2xl"><LiveSearch big {...searchProps} /></div>
          {savedNote}
        </div>
      </main>
    );
  }

  const supabase = await createClient();
  let query = supabase.from("clients").select("id, code, name, nationality, address", { count: "exact" });
  query = query.or(`code.ilike.%${q}%,name.ilike.%${q}%,nationality.ilike.%${q}%`);
  const { data, count, error } = await query.order("code").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const rows = (data ?? []) as Row[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader eyebrow="Records" title="Clients">
          Search results. Click a client to open it.
        </PageHeader>
        {addButton}
      </div>

      {savedNote}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-xl"><LiveSearch key={sp.q ?? ""} defaultValue={sp.q} {...searchProps} /></div>
        <p className="text-sm text-mute">
          <span className="font-semibold text-ink">{total.toLocaleString()}</span> client{total === 1 ? "" : "s"}
          {pages > 1 && <> · page {page} of {pages}</>}
        </p>
      </div>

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
