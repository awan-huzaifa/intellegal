import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/trademark-watch";
import { getNationalities } from "../next-codes";
import { ClientForm, type ClientRecord } from "../client-form";

export const metadata: Metadata = { title: "Edit client · Clients" };

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const record = data as ClientRecord & { updated_at?: string };
  const nationalities = await getNationalities(supabase);

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8">
      <PageHeader eyebrow="Clients" title={record.name || "Edit client"}>
        {record.code}{record.updated_at && <> · last updated {fmtDate(record.updated_at)}</>}
      </PageHeader>
      <ClientForm record={record} nationalities={nationalities} />
    </main>
  );
}
