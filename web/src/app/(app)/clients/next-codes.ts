import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Next free code per letter, e.g. { A: "A059", B: "B016", ... } (letters with no clients start at 001). */
export async function getNextCodes(supabase: Supabase): Promise<Record<string, string>> {
  const PAGE = 1000; // Supabase returns at most 1,000 rows per request
  const max: Record<string, number> = {};
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from("clients").select("code").order("code").range(from, from + PAGE - 1);
    if (error || !data) break;
    for (const { code } of data) {
      const m = /^([A-Z])(\d+)$/.exec(code ?? "");
      if (m) max[m[1]] = Math.max(max[m[1]] ?? 0, +m[2]);
    }
    if (data.length < PAGE) break;
  }
  const next: Record<string, string> = {};
  for (let c = 65; c <= 90; c++) {
    const L = String.fromCharCode(c);
    next[L] = L + String((max[L] ?? 0) + 1).padStart(3, "0");
  }
  return next;
}

/** Every distinct nationality already used (case-insensitive), sorted A–Z. */
export async function getNationalities(supabase: Supabase): Promise<string[]> {
  const PAGE = 1000;
  const byKey = new Map<string, string>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from("clients").select("nationality")
      .not("nationality", "is", null).order("id").range(from, from + PAGE - 1);
    if (error || !data) break;
    for (const { nationality } of data) {
      const v = (nationality ?? "").replace(/\s+/g, " ").trim();
      if (v && !byKey.has(v.toLowerCase())) byKey.set(v.toLowerCase(), v);
    }
    if (data.length < PAGE) break;
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b));
}
