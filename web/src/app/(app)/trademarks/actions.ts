"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type TrademarkFormState = { error?: string };

const TEXT = ["client", "mark", "application_no", "tmj_no", "device", "remarks", "status"] as const;
const DATES = [
  "filing_date", "priority_date", "show_cause_date", "response_date", "pa_filed_date", "acceptance_date",
  "publication_date", "tm11_date", "registration_date", "renewed_upto",
] as const;

export async function saveTrademark(_prev: TrademarkFormState, form: FormData): Promise<TrademarkFormState> {
  const id = String(form.get("id") ?? "") || null;
  const row: Record<string, string | number | null> = {};

  for (const k of TEXT) row[k] = String(form.get(k) ?? "").trim() || null;
  for (const k of DATES) {
    const v = String(form.get(k) ?? "").trim();
    if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { error: `Invalid date in "${k.replace(/_/g, " ")}".` };
    row[k] = v || null;
  }

  if (!row.client) return { error: "Client is required." };
  if (!row.mark) return { error: "Mark is required." };

  const cls = String(form.get("class") ?? "").trim();
  if (cls && !/^\d+$/.test(cls)) return { error: "Class must be a whole number." };
  row.class = cls ? +cls : null;

  const serial = String(form.get("serial_no") ?? "").trim();
  if (serial && !/^\d+$/.test(serial)) return { error: "Serial no. must be a whole number." };
  row.serial_no = serial ? +serial : null;

  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("trademarks").update({ ...row, updated_at: new Date().toISOString() }).eq("id", id).select("id")
    : await supabase.from("trademarks").insert(row).select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "Not saved: you may not have permission to change this record." };

  revalidatePath("/", "layout");
  redirect(`/trademarks?saved=${encodeURIComponent(String(row.mark))}`);
}
