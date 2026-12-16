"use server";

import { createClient } from "@/lib/supabase/server";
import type { ClientOption } from "./client-picker";

/** All clients as {id, code, name}, sorted by code (for the trademark form's client picker). */
export async function getClientOptions(): Promise<ClientOption[]> {
  const supabase = await createClient();
  const PAGE = 1000; // Supabase returns at most 1,000 rows per request
  const out: ClientOption[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from("clients").select("id, code, name").order("code").range(from, from + PAGE - 1);
    if (error || !data) break;
    out.push(...data);
    if (data.length < PAGE) break;
  }
  return out;
}
