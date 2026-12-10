"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Deletes a journal with its entries and matches (DB cascade), its upload records and its PDFs. */
export async function deleteJournal(journalId: string): Promise<{ error?: string }> {
  const supabase = await createClient();

  const { data: uploads, error: upErr } = await supabase
    .from("journal_uploads").select("id, file_path, status").eq("journal_id", journalId);
  if (upErr) return { error: upErr.message };
  if (uploads?.some((u) => u.status === "queued" || u.status === "processing"))
    return { error: "This journal is still being processed. Try again when it's done." };

  const { data: deleted, error: delErr } = await supabase
    .from("journals").delete().eq("id", journalId).select("id");
  if (delErr) return { error: delErr.message };
  if (!deleted?.length)
    return { error: "Journal not deleted. Has supabase/journal_delete.sql been run?" };

  // Cleanup after the journal is gone. Failures here leave only orphaned files, so don't block on them.
  if (uploads?.length) {
    await supabase.from("journal_uploads").delete().in("id", uploads.map((u) => u.id));
    await supabase.storage.from("journals").remove(uploads.map((u) => u.file_path));
  }

  revalidatePath("/", "layout");
  return {};
}
