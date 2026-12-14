"use server";

import type { SearchHit } from "@/components/live-search";
import { createClient } from "@/lib/supabase/server";
import { INACTIVE_STATUSES } from "@/lib/types";

const MAX = 8;

/** Live search for the Trademarks Data search box: mark, client, application no. or serial no. */
export async function searchTrademarks(text: string): Promise<SearchHit[]> {
  const q = text.replace(/[%,()*\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
  if (!q) return [];

  const supabase = await createClient();
  const ors = [`mark.ilike.%${q}%`, `client.ilike.%${q}%`, `application_no.ilike.%${q}%`];
  if (/^\d{1,9}$/.test(q)) ors.push(`serial_no.eq.${q}`);
  const { data } = await supabase.from("trademarks")
    .select("id, serial_no, mark, client, class, application_no, status, device")
    .or(ors.join(",")).order("mark").limit(40);

  // Best matches first: mark starts with the text, then mark contains it, then the rest.
  const l = q.toLowerCase();
  const score = (m: string | null) => (!m ? 3 : m.toLowerCase().startsWith(l) ? 0 : m.toLowerCase().includes(l) ? 1 : 2);
  const rows = (data ?? []).sort((a, b) => score(a.mark) - score(b.mark)).slice(0, MAX);

  const paths = rows.map((r) => r.device).filter((d): d is string => !!d);
  const { data: signed } = paths.length
    ? await supabase.storage.from("devices").createSignedUrls(paths, 3600)
    : { data: [] };
  const thumb = new Map((signed ?? []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]));

  return rows.map((r) => ({
    id: r.id,
    href: `/trademarks/${r.id}`,
    title: r.mark || "—",
    subtitle: [r.client, r.class != null && `Class ${r.class}`, r.application_no && `App. ${r.application_no}`,
      r.serial_no != null && `S. no. ${r.serial_no}`].filter(Boolean).join(" · "),
    badge: r.status ? { text: r.status, muted: INACTIVE_STATUSES.includes(r.status) } : null,
    thumb: r.device ? thumb.get(r.device) ?? null : null,
  }));
}
