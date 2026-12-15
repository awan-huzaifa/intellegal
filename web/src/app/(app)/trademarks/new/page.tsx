import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { getClassGoods } from "../class-goods";
import { getClientNames } from "../client-names";
import { getClientOptions } from "../client-options";
import { TrademarkForm } from "../trademark-form";

export const metadata: Metadata = { title: "Add trademark · Trademarks Data" };

export default async function NewTrademarkPage() {
  const supabase = await createClient();
  const { data: last } = await supabase.from("trademarks").select("serial_no").not("serial_no", "is", null)
    .order("serial_no", { ascending: false }).limit(1);
  const nextSerial = (last?.[0]?.serial_no ?? 0) + 1;
  const [clientNames, classGoods, clients] = await Promise.all([
    getClientNames(supabase), getClassGoods(supabase), getClientOptions(),
  ]);

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8">
      <PageHeader eyebrow="Trademarks Data" title="Add trademark">
        New marks are checked against every journal uploaded from now on.
      </PageHeader>
      <TrademarkForm record={{ serial_no: nextSerial, status: "Pending" }} clientNames={clientNames} classGoods={classGoods} clients={clients} />
    </main>
  );
}
