"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type WordStatus = "collecting" | "approved" | "rejected";

/** Approve (use in the engine later), reject (never use), or reset a common word. */
export async function setWordStatus(word: string, status: WordStatus): Promise<{ error?: string }> {
  if (!["collecting", "approved", "rejected"].includes(status)) return { error: "Invalid status" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const decided = status !== "collecting";
  const { data, error } = await supabase.from("common_words").update({
    status,
    decided_by: decided ? user?.id ?? null : null,
    decided_at: decided ? new Date().toISOString() : null,
  }).eq("word", word).select("word");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "Word not found" };
  revalidatePath("/trademark-watch/common-words");
  return {};
}
