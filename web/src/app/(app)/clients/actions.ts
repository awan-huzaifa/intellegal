"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type ClientFormState = { error?: string };

const clean = (v: FormDataEntryValue | null) => String(v ?? "").replace(/\s+/g, " ").trim();

export async function saveClient(_prev: ClientFormState, form: FormData): Promise<ClientFormState> {
  const id = clean(form.get("id")) || null;
  const row = {
    code: clean(form.get("code")).toUpperCase(),
    name: clean(form.get("name")),
    nationality: clean(form.get("nationality")) || null,
    address: String(form.get("address") ?? "").trim() || null,
  };

  if (!row.code) return { error: "Code is required." };
  if (!/^[A-Z0-9-]+$/.test(row.code)) return { error: "Code can only contain letters, numbers and dashes (e.g. B016)." };
  if (!row.name) return { error: "Name is required." };

  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("clients").update({ ...row, updated_at: new Date().toISOString() }).eq("id", id).select("id")
    : await supabase.from("clients").insert(row).select("id");
  if (error) {
    if (error.code === "23505") return { error: `Code ${row.code} is already used by another client.` };
    return { error: error.message };
  }
  if (!data?.length) return { error: "Not saved: you may not have permission to change this client." };

  revalidatePath("/clients");
  redirect(`/clients?saved=${encodeURIComponent(row.name)}`);
}
