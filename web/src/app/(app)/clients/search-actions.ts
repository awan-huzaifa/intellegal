"use server";

import type { SearchHit } from "@/components/live-search";
import { createClient } from "@/lib/supabase/server";

const MAX = 8;

/** Live search for the Clients search box: name, code or nationality. */
export async function searchClients(text: string): Promise<SearchHit[]> {
  const q = text.replace(/[%,()*\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
  if (!q) return [];

  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("id, code, name, nationality")
    .or(`name.ilike.%${q}%,code.ilike.%${q}%,nationality.ilike.%${q}%`).order("name").limit(40);

  // Best first: code is exactly the text, then name starts with it, then a word in the name starts with it, then the rest.
  const l = q.toLowerCase();
  const score = (c: { code: string; name: string }) => {
    const n = c.name.toLowerCase();
    if (c.code.toLowerCase() === l) return 0;
    if (n.startsWith(l)) return 1;
    if (n.split(/[^a-z0-9]+/).some((w) => w.startsWith(l))) return 2;
    return n.includes(l) ? 3 : 4;
  };
  return (data ?? []).sort((a, b) => score(a) - score(b)).slice(0, MAX).map((c) => ({
    id: c.id,
    href: `/clients/${c.id}`,
    title: c.name,
    subtitle: [c.code, c.nationality].filter(Boolean).join(" · "),
  }));
}
