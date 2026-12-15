import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { ADVOCATES, nationalityAdjective, tm1Missing } from "@/lib/forms/tm1";
import { createClient } from "@/lib/supabase/server";
import { Tm1Form } from "./tm1-form";

export const metadata: Metadata = { title: "Form TM-1 · Trademarks Data" };

export default async function Tm1Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: tm, error } = await supabase.from("trademarks")
    .select("id, serial_no, mark, class, client, client_code, filing_date, goods, use_since, device").eq("id", id).maybeSingle();
  if (error) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-8">
        <p className="rounded-md bg-accent-50 px-3 py-2 text-sm text-danger">
          {/client_code/.test(error.message)
            ? "The client link column is missing. Run supabase/trademark_client_link.sql in Supabase, then reload."
            : `Couldn't load the trademark: ${error.message}`}
        </p>
      </main>
    );
  }
  if (!tm) notFound();

  const missing = tm1Missing(tm);
  if (missing.length) {
    return (
      <main className="mx-auto max-w-4xl space-y-4 px-4 py-8 sm:px-8">
        <PageHeader eyebrow="Form templates" title="Form TM-1">New trademark application · {tm.mark || "—"}</PageHeader>
        <p className="rounded-md bg-warning/10 px-3 py-2 text-sm text-graphite">
          Before creating Form TM-1, fill in and save these on the trademark: <strong>{missing.join(", ")}</strong>.{" "}
          <Link href={`/trademarks/${id}`} className="font-medium text-accent hover:underline">Edit the trademark</Link>
        </p>
      </main>
    );
  }

  // Linked client (by code): name, nationality and address come from Clients.
  const { data: client } = await supabase.from("clients").select("code, name, nationality, address").eq("code", tm.client_code).maybeSingle();

  // Device picture (page 2). Some old records hold a description instead of an uploaded picture.
  const devicePath = tm.device && /^[0-9a-f-]{36}\.(png|jpg|webp)$/i.test(tm.device) ? tm.device : null;
  const { data: signed } = devicePath
    ? await supabase.storage.from("devices").createSignedUrl(devicePath, 3600)
    : { data: null };

  // Forms already numbered per date, so the form can show which number ("01", "02"…) it will get.
  const { data: filings } = await supabase.from("form_filings").select("filing_date, seq, trademark_id").eq("form", "TM-1");

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader eyebrow="Form templates" title="Form TM-1">
          New trademark application · {tm.mark || "—"}{tm.client_code && <> · {tm.client_code}</>}
        </PageHeader>
        <Link href={`/trademarks/${id}`} className="text-sm font-medium text-graphite hover:text-accent">← Back to trademark</Link>
      </div>

      <Tm1Form
        trademarkId={id}
        serialNo={tm.serial_no}
        defaults={{
          date: tm.filing_date ?? new Date().toISOString().slice(0, 10),
          client: client?.name ?? tm.client ?? "",
          nationality: nationalityAdjective(client?.nationality),
          address: client?.address ?? "",
          mark: tm.mark ?? "",
          cls: tm.class == null ? "" : String(tm.class),
          goods: tm.goods ?? "",
          useSince: tm.use_since == null ? "" : String(tm.use_since),
        }}
        deviceUrl={signed?.signedUrl ?? null}
        advocates={ADVOCATES}
        filings={(filings ?? []).map((f) => ({ date: f.filing_date as string, seq: f.seq as number, mine: f.trademark_id === id }))}
      />
    </main>
  );
}
