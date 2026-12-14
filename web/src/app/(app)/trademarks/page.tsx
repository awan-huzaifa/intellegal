import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/trademark-watch";
import { INACTIVE_STATUSES } from "@/lib/types";
import { LiveSearch } from "@/components/live-search";
import { searchTrademarks } from "./search-actions";

export const metadata: Metadata = { title: "Trademarks Data" };

const PAGE_SIZE = 50;
const searchProps = {
  search: searchTrademarks,
  resultsPath: "/trademarks",
  placeholder: "Search by mark, client, application no. or serial no.",
  noun: "trademarks",
};

type Row = {
  id: string;
  serial_no: number | null;
  client: string;
  mark: string | null;
  class: number | null;
  application_no: string | null;
  filing_date: string | null;
  status: string | null;
  device: string | null;
};

type Search = { q?: string; page?: string; saved?: string };

function href(q: string | undefined, page: number) {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return `/trademarks${s ? `?${s}` : ""}`;
}

export default async function TrademarksPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = sp.q?.replace(/[%,()]/g, " ").trim();

  const addButton = (
    <Link href="/trademarks/new"
      className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-700">
      + Add trademark
    </Link>
  );
  const savedNote = sp.saved && (
    <p className="rounded-md bg-success/10 px-3 py-2 text-sm text-success">Saved “{sp.saved}”.</p>
  );

  // No search yet: just the search box, Google-style. Records are only listed after a search.
  if (!q) {
    return (
      <main className="mx-auto flex min-h-[80vh] max-w-7xl flex-col px-4 py-8 sm:px-8">
        <div className="flex justify-end">{addButton}</div>
        <div className="flex flex-1 flex-col items-center justify-center gap-8 pb-24">
          <div className="text-center">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent">Records</p>
            <h1 className="mt-1 font-serif text-4xl text-ink sm:text-5xl">Trademarks Data</h1>
            <p className="mt-2 text-sm text-mute">Find a trademark record by mark, client, application no. or serial no.</p>
          </div>
          <div className="w-full max-w-2xl"><LiveSearch big {...searchProps} /></div>
          {savedNote}
        </div>
      </main>
    );
  }

  const supabase = await createClient();
  let query = supabase.from("trademarks")
    .select("id, serial_no, client, mark, class, application_no, filing_date, status, device", { count: "exact" });
  query = query.or(`client.ilike.%${q}%,mark.ilike.%${q}%,application_no.ilike.%${q}%`);
  const { data, count, error } = await query
    .order("serial_no", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const rows = (data ?? []) as Row[];
  // Short-lived links for device thumbnails (the bucket is private).
  const devicePaths = rows.map((r) => r.device).filter((d): d is string => !!d);
  const { data: signed } = devicePaths.length
    ? await supabase.storage.from("devices").createSignedUrls(devicePaths, 3600)
    : { data: [] };
  const thumb = new Map((signed ?? []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]));
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader eyebrow="Records" title="Trademarks Data">
          Search results. Click a record to open it.
        </PageHeader>
        {addButton}
      </div>

      {savedNote}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-xl"><LiveSearch key={sp.q} defaultValue={sp.q} {...searchProps} /></div>
        <p className="text-sm text-mute">
          <span className="font-semibold text-ink">{total.toLocaleString()}</span> result{total === 1 ? "" : "s"} for “{q}”
          {pages > 1 && <> · page {page} of {pages}</>}
        </p>
      </div>

      {error && <p className="rounded-md bg-accent-50 px-3 py-2 text-sm text-danger">Error: {error.message}</p>}

      <div className="overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line bg-stone/60 text-[11px] uppercase tracking-[0.12em] text-mute">
            <tr>
              <th className="w-16 px-4 py-2.5 font-medium">S. no.</th>
              <th className="px-4 py-2.5 font-medium">Mark</th>
              <th className="px-4 py-2.5 font-medium">Client</th>
              <th className="px-4 py-2.5 font-medium">Class</th>
              <th className="px-4 py-2.5 font-medium">Application no.</th>
              <th className="px-4 py-2.5 font-medium">Filed</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {rows.map((t) => {
              const inactive = !!t.status && INACTIVE_STATUSES.includes(t.status);
              const open = `/trademarks/${t.id}`;
              return (
                <tr key={t.id} className="group hover:bg-paper">
                  <td className="px-4 py-2.5 tabular-nums text-mute"><Link href={open} className="block">{t.serial_no ?? "—"}</Link></td>
                  <td className="px-4 py-2.5">
                    <Link href={open} className="flex items-center gap-2.5 font-semibold text-ink group-hover:text-accent">
                      {t.device && thumb.get(t.device) && (
                        // eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage
                        <img src={thumb.get(t.device)} alt="" className="h-8 w-8 shrink-0 rounded border border-line bg-white object-contain" />
                      )}
                      {t.mark || "—"}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-graphite"><Link href={open} className="block">{t.client}</Link></td>
                  <td className="px-4 py-2.5 tabular-nums"><Link href={open} className="block">{t.class ?? "—"}</Link></td>
                  <td className="px-4 py-2.5 tabular-nums"><Link href={open} className="block">{t.application_no || "—"}</Link></td>
                  <td className="px-4 py-2.5 whitespace-nowrap"><Link href={open} className="block">{fmtDate(t.filing_date)}</Link></td>
                  <td className="px-4 py-2.5">
                    <Link href={open} className="block">
                      {t.status ? (
                        <span className={`rounded px-2 py-0.5 text-xs font-medium ${inactive ? "bg-stone text-mute" : "bg-success/10 text-success"}`}>
                          {t.status}
                        </span>
                      ) : <span className="text-mute">—</span>}
                    </Link>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && !error && (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-mute">No trademarks match your search.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <nav className="flex justify-center gap-2 text-sm">
          {page > 1 && <Link href={href(sp.q, page - 1)} className="rounded-full bg-white px-3 py-1 ring-1 ring-line hover:bg-stone">← Previous</Link>}
          {page < pages && <Link href={href(sp.q, page + 1)} className="rounded-full bg-white px-3 py-1 ring-1 ring-line hover:bg-stone">Next →</Link>}
        </nav>
      )}
    </main>
  );
}
