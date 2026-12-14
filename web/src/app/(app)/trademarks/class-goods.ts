import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Goods text for each class, from the class_goods table ({} if the table isn't there yet). */
export async function getClassGoods(supabase: Supabase): Promise<Record<number, string>> {
  const { data } = await supabase.from("class_goods").select("class, goods");
  return Object.fromEntries((data ?? []).map((r) => [r.class, r.goods]));
}
