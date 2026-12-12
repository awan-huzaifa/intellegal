import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Every distinct client name in trademarks (case-insensitive), sorted A–Z. */
export async function getClientNames(supabase: Supabase): Promise<string[]> {
  const PAGE = 1000;
  const byKey = new Map<string, string>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from("trademarks").select("client")
      .not("client", "is", null).order("id").range(from, from + PAGE - 1);
    if (error || !data) break;
    for (const { client } of data) {
      const name = (client ?? "").replace(/\s+/g, " ").trim();
      const key = name.toLowerCase();
      if (name && !byKey.has(key)) byKey.set(key, name);
    }
    if (data.length < PAGE) break;
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b));
}
