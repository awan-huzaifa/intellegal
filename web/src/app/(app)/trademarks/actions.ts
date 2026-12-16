"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { STATUSES } from "@/lib/trademark-status";

export type TrademarkFormState = { error?: string };

const TEXT = ["client", "mark", "application_no", "tmj_no", "device", "device_title", "goods", "remarks", "status"] as const;
const DEVICE_PATH = /^[0-9a-f-]{36}\.(png|jpg|webp)$/i;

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

  const clientCode = String(form.get("client_code") ?? "").trim().toUpperCase();
  if (!clientCode) return { error: "Client code is required. Pick the client from the list." };
  row.client_code = clientCode;
  if (!row.mark) return { error: "Mark is required." };

  const cls = String(form.get("class") ?? "").trim();
  if (cls && !/^\d+$/.test(cls)) return { error: "Class must be a whole number." };
  row.class = cls ? +cls : null;

  const useSince = String(form.get("use_since") ?? "").trim();
  if (useSince && !/^\d+$/.test(useSince)) return { error: "Use since must be a whole number." };
  row.use_since = useSince ? +useSince : null;

  const serial = String(form.get("serial_no") ?? "").trim();
  if (serial && !/^\d+$/.test(serial)) return { error: "Serial no. must be a whole number." };
  row.serial_no = serial ? +serial : null;

  // Device = path of an image uploaded to the `devices` bucket by the form (or empty).
  if (row.device && !DEVICE_PATH.test(String(row.device))) return { error: "Invalid device image. Please upload it again." };

  const supabase = await createClient();
  const { data: before } = id
    ? await supabase.from("trademarks").select("device, status").eq("id", id).maybeSingle()
    : { data: null };

  // Status comes from the dropdown; an older free-text status may stay as it was.
  if (row.status && !STATUSES.includes(String(row.status)) && row.status !== before?.status?.trim()) {
    return { error: "Choose a status from the list." };
  }

  const { data, error } = id
    ? await supabase.from("trademarks").update({ ...row, updated_at: new Date().toISOString() }).eq("id", id).select("id")
    : await supabase.from("trademarks").insert(row).select("id");
  if (error) {
    if (error.code === "23503") return { error: `Client code ${row.client_code} isn't in the client list.` };
    if (/client_code/.test(error.message)) return { error: "Run supabase/trademark_client_link.sql first." };
    return { error: error.message };
  }
  if (!data?.length) return { error: "Not saved: you may not have permission to change this record." };

  // Replaced or removed image: delete the old file so storage doesn't fill with unused logos.
  const old = before?.device as string | null | undefined;
  if (old && old !== row.device && DEVICE_PATH.test(old)) await supabase.storage.from("devices").remove([old]);

  revalidatePath("/", "layout");
  redirect(`/trademarks?saved=${encodeURIComponent(String(row.mark))}`);
}
