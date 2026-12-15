import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { tm1Missing } from "@/lib/forms/tm1";
import { fmtDate } from "@/lib/trademark-watch";
import { getClassGoods } from "../class-goods";
import { getClientNames } from "../client-names";
import { getClientOptions } from "../client-options";
import { TrademarkForm, type TrademarkRecord } from "../trademark-form";

export const metadata: Metadata = { title: "Edit trademark · Trademarks Data" };

export default async function EditTrademarkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data } = await supabase.from("trademarks").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const record = data as TrademarkRecord & { updated_at?: string };
  const { data: signed } = record.device
    ? await supabase.storage.from("devices").createSignedUrl(record.device, 3600)
    : { data: null };
  const [clientNames, classGoods, clients] = await Promise.all([
    getClientNames(supabase), getClassGoods(supabase), getClientOptions(),
  ]);

  // Form TM-1 needs these saved on the trademark first.
  const missing = tm1Missing(record as Parameters<typeof tm1Missing>[0]);
  const tm1Ready = missing.length === 0;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader eyebrow="Trademarks Data" title={record.mark || "Edit trademark"}>
          {record.client}{record.updated_at && <> · last updated {fmtDate(record.updated_at)}</>}
        </PageHeader>
        {tm1Ready ? (
          <Link href={`/trademarks/${id}/tm1`}
            className="rounded-md border border-accent px-4 py-2 text-sm font-medium text-accent transition hover:bg-accent-50">
            Create Form TM-1
          </Link>
        ) : (
          <div className="max-w-xs text-right">
            <span aria-disabled="true"
              className="inline-block cursor-not-allowed rounded-md border border-line px-4 py-2 text-sm font-medium text-mute">
              Create Form TM-1
            </span>
            <p className="mt-1 text-[11px] text-mute">Fill in and save first: {missing.join(", ")}.</p>
          </div>
        )}
      </div>
      <TrademarkForm record={record} deviceUrl={signed?.signedUrl ?? null} clientNames={clientNames} classGoods={classGoods} clients={clients} />
    </main>
  );
}
