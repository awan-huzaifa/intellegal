import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/trademark-watch";
import { getClassGoods } from "../class-goods";
import { getClientNames } from "../client-names";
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
  const [clientNames, classGoods] = await Promise.all([getClientNames(supabase), getClassGoods(supabase)]);

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8">
      <PageHeader eyebrow="Trademarks Data" title={record.mark || "Edit trademark"}>
        {record.client}{record.updated_at && <> · last updated {fmtDate(record.updated_at)}</>}
      </PageHeader>
      <TrademarkForm record={record} deviceUrl={signed?.signedUrl ?? null} clientNames={clientNames} classGoods={classGoods} />
    </main>
  );
}
